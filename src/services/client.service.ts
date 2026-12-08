import mongoose, { isValidObjectId, type ClientSession } from "mongoose";
import {
  CLIENT_FIELDS,
  CLIENT_RECORD_FIELDS,
  ClientModel,
  toClientRecord,
  toClientSnapshot,
  toPublicClient,
  type ClientRecord,
  type ClientSnapshot,
  type PublicClient,
} from "../models/client.model.js";
import { toClientExtra } from "../models/clientExtraFields.js";
import { VisitModel } from "../models/visit.model.js";
import type { NewClientInput } from "../validators/common.schemas.js";
import type {
  ListClientsQuery,
  LookupKey,
  MatchClientsQuery,
  UpdateClientInput,
} from "../validators/client.schemas.js";
import { recordActivity, type Actor } from "./activity.service.js";
import { HttpError } from "../utils/HttpError.js";
import { buildSearchText, searchRegex } from "../utils/search.js";

const UK_COLLATION = { locale: "uk", strength: 2 } as const;

function notFound(): HttpError {
  return new HttpError(404, "CLIENT_NOT_FOUND", "Клієнта не знайдено");
}

function eidTaken(existing: PublicClient): HttpError {
  return new HttpError(409, "CLIENT_EID_EXISTS", "Клієнт з таким єАйді вже існує", {
    field: "eid",
    client: existing,
  });
}

function joinName(s: ClientSnapshot): string {
  return [s.lastName, s.firstName, s.middleName].filter(Boolean).join(" ");
}

export type ClientPage = {
  items: PublicClient[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export async function list({ page, limit, q }: ListClientsQuery): Promise<ClientPage> {
  const filter: Record<string, unknown> = {};
  const regex = searchRegex(q);
  if (regex) filter.searchText = regex;

  const [total, docs] = await Promise.all([
    ClientModel.countDocuments(filter),
    ClientModel.find(filter)
      .sort({ lastName: 1, firstName: 1, middleName: 1, _id: 1 })
      .collation(UK_COLLATION)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  return {
    items: docs.map(toPublicClient),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getById(id: string): Promise<PublicClient> {
  if (!isValidObjectId(id)) throw notFound();
  const client = await ClientModel.findById(id).lean();
  if (!client) throw notFound();
  return toPublicClient(client);
}

export async function match(query: MatchClientsQuery): Promise<PublicClient[]> {
  if (query.eid) {
    const byEid = await ClientModel.findOne({ eid: query.eid }).lean();
    if (byEid) return [toPublicClient(byEid)];
  }

  if (query.lastName && query.firstName && query.birthDate) {
    const byName = await ClientModel.find({
      lastName: query.lastName,
      firstName: query.firstName,
      birthDate: query.birthDate,
    })
      .collation(UK_COLLATION)
      .limit(5)
      .lean();
    return byName.map(toPublicClient);
  }

  return [];
}

export async function lookup(keys: LookupKey[]): Promise<(PublicClient | null)[]> {
  const eids = [...new Set(keys.map((k) => k.eid).filter((e): e is string => Boolean(e)))];

  const [byEidDocs, byNameDocs] = await Promise.all([
    ClientModel.find({ eid: { $in: eids } }).lean(),
    ClientModel.find({
      $or: keys.map((k) => ({ lastName: k.lastName, firstName: k.firstName, birthDate: k.birthDate })),
    })
      .collation(UK_COLLATION)
      .sort({ createdAt: 1 })
      .lean(),
  ]);

  const lower = (v: string) => v.toLocaleLowerCase("uk");

  return keys.map((key) => {
    const eidHit = key.eid ? byEidDocs.find((doc) => doc.eid === key.eid) : undefined;
    if (eidHit) return toPublicClient(eidHit);

    const nameHit = byNameDocs.find(
      (doc) =>
        lower(doc.lastName) === lower(key.lastName) &&
        lower(doc.firstName) === lower(key.firstName) &&
        doc.birthDate === key.birthDate &&
        (!doc.eid || !key.eid || doc.eid === key.eid),
    );
    return nameHit ? toPublicClient(nameHit) : null;
  });
}

export async function assertEidFree(eid: string | null | undefined): Promise<void> {
  if (!eid) return;
  const existing = await ClientModel.findOne({ eid }).lean();
  if (existing) throw eidTaken(toPublicClient(existing));
}

export async function createInSession(
  person: NewClientInput,
  actor: Actor,
  session: ClientSession,
): Promise<ClientSnapshot & { _id: mongoose.Types.ObjectId }> {
  const snapshot: ClientSnapshot = {
    lastName: person.lastName,
    firstName: person.firstName,
    middleName: person.middleName ?? null,
    birthDate: person.birthDate,
    eid: person.eid ?? null,
    phone: person.phone ?? null,
  };
  const extra = toClientExtra(person);
  const [created] = await ClientModel.create(
    [{ ...snapshot, ...extra, searchText: buildSearchText(snapshot), createdBy: actor.userId }],
    { session },
  );
  return { _id: created!._id, ...snapshot };
}

export async function update(id: string, input: UpdateClientInput, actor: Actor): Promise<PublicClient> {
  if (!isValidObjectId(id)) throw notFound();
  const current = await ClientModel.findById(id).lean();
  if (!current) throw notFound();

  const before = toClientRecord(current);
  const after: ClientRecord = {
    ...before,
    ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)),
  } as ClientRecord;

  const changes = CLIENT_RECORD_FIELDS.filter((f) => before[f] !== after[f]);
  if (changes.length === 0) return toPublicClient(current);

  const person = toClientSnapshot(after);
  const personChanged = CLIENT_FIELDS.some((f) => before[f] !== after[f]);

  if (changes.includes("eid") && after.eid) {
    const other = await ClientModel.findOne({ eid: after.eid, _id: { $ne: current._id } }).lean();
    if (other) throw eidTaken(toPublicClient(other));
  }

  const searchText = buildSearchText(person);

  await mongoose.connection.transaction(async (session) => {
    await ClientModel.updateOne(
      { _id: current._id },
      { $set: { ...after, searchText, updatedBy: actor.userId } },
      { session },
    );

    if (personChanged) {
      await VisitModel.updateMany({ clientId: current._id }, { $set: { ...person, searchText } }, { session });
    }

    await recordActivity({
      action: "update",
      entity: "client",
      entityId: current._id,
      actor,
      subjectName: joinName(after),
      subjectBirthDate: after.birthDate,
      before,
      after,
      changes,
      session,
    });
  });

  return getById(id);
}
