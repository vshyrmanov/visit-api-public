import mongoose, { isValidObjectId, Types } from "mongoose";
import { ClientModel, toClientSnapshot, type ClientSnapshot } from "../models/client.model.js";
import { PurposeModel } from "../models/purpose.model.js";
import {
  SNAPSHOT_FIELDS,
  VisitModel,
  joinFullName,
  toPublicVisit,
  toSnapshot,
  type PopulatedVisit,
  type PublicVisit,
  type VisitSnapshot,
} from "../models/visit.model.js";
import type {
  CreateVisitInput,
  ListVisitsQuery,
  UpdateVisitInput,
  VisitSort,
} from "../validators/visit.schemas.js";
import { recordActivity, type Actor } from "./activity.service.js";
import * as clientService from "./client.service.js";
import { HttpError } from "../utils/HttpError.js";
import { buildSearchText, searchRegex } from "../utils/search.js";

const UK_COLLATION = { locale: "uk", strength: 2 } as const;

const POPULATE = [
  { path: "purposes", select: "name isArchived" },
  { path: "createdBy", select: "fullName login" },
];

function notFound(): HttpError {
  return new HttpError(404, "VISIT_NOT_FOUND", "Візит не знайдено");
}

function fieldError(field: string, message: string, code = "VALIDATION_ERROR"): HttpError {
  return new HttpError(400, code, message, [{ field, message }]);
}

function diffFields(before: VisitSnapshot, after: VisitSnapshot): string[] {
  return SNAPSHOT_FIELDS.filter((field) => {
    if (field === "purposes") {
      const a = before.purposes.map((p) => p.id).sort().join(",");
      const b = after.purposes.map((p) => p.id).sort().join(",");
      return a !== b;
    }
    return before[field] !== after[field];
  });
}

async function resolvePurposes(
  ids: string[],
  alreadyOnVisit: { id: string; name: string }[] = [],
): Promise<{ id: string; name: string }[]> {
  const known = new Map(alreadyOnVisit.map((p) => [p.id, p.name]));
  const toCheck = ids.filter((id) => !known.has(id));

  if (toCheck.length > 0) {
    const found = await PurposeModel.find({ _id: { $in: toCheck }, isArchived: false })
      .select("name")
      .lean();
    if (found.length !== toCheck.length) {
      throw fieldError("purposes", "Одна з цілей не існує або архівна", "INVALID_PURPOSE");
    }
    for (const p of found) known.set(p._id.toString(), p.name);
  }

  return ids.map((id) => ({ id, name: known.get(id)! }));
}

function checkDates(s: Pick<VisitSnapshot, "visitDate" | "receiveDate">): void {
  if (s.receiveDate && s.receiveDate < s.visitDate) {
    throw fieldError("receiveDate", "Дата отримання не може бути раніше дати візиту");
  }
}

async function findPopulated(id: string): Promise<PopulatedVisit> {
  if (!isValidObjectId(id)) throw notFound();
  const visit = await VisitModel.findOne({ _id: id, isDeleted: false })
    .populate(POPULATE)
    .lean<PopulatedVisit>();
  if (!visit) throw notFound();
  return visit;
}

export type VisitPage = {
  items: PublicVisit[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

function sortSpec(sort: VisitSort, dir: 1 | -1): Record<string, 1 | -1> {
  switch (sort) {
    case "visitDate":
      return { visitDate: dir, createdAt: dir, _id: dir };
    case "receiveDate":
      return { receiveDate: dir, visitDate: -1, _id: dir };
    case "name":
      return { lastName: dir, firstName: dir, middleName: dir, _id: dir };
    case "createdAt":
      return { createdAt: dir, _id: dir };
  }
}

export async function list(query: ListVisitsQuery): Promise<VisitPage> {
  const { page, limit, q, sort, order, clientId } = query;

  const filter: Record<string, unknown> = { isDeleted: false };
  const regex = searchRegex(q);
  if (regex) filter.searchText = regex;
  if (clientId) filter.clientId = new Types.ObjectId(clientId);

  const [total, docs] = await Promise.all([
    VisitModel.countDocuments(filter),
    VisitModel.find(filter)
      .sort(sortSpec(sort, order === "asc" ? 1 : -1))
      .collation(UK_COLLATION)
      .skip((page - 1) * limit)
      .limit(limit)
      .populate(POPULATE)
      .lean<PopulatedVisit[]>(),
  ]);

  return {
    items: docs.map(toPublicVisit),
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export async function getById(id: string): Promise<PublicVisit> {
  return toPublicVisit(await findPopulated(id));
}

export async function create(input: CreateVisitInput, actor: Actor): Promise<PublicVisit> {
  const purposes = await resolvePurposes(input.purposes);

  const visitFields = {
    visitDate: input.visitDate,
    receiveDate: input.receiveDate ?? null,
    purposes,
    status: input.status,
    notes: input.notes ?? null,
  };
  checkDates(visitFields);

  let existing: (ClientSnapshot & { _id: Types.ObjectId }) | null = null;
  if (input.clientId) {
    const found = await ClientModel.findById(input.clientId).lean();
    if (!found) throw new HttpError(404, "CLIENT_NOT_FOUND", "Клієнта не знайдено");
    existing = { _id: found._id, ...toClientSnapshot(found) };
  } else {
    await clientService.assertEidFree(input.client!.eid);
  }

  const id = new Types.ObjectId();

  await mongoose.connection.transaction(async (session) => {
    const client = existing ?? (await clientService.createInSession(input.client!, actor, session));
    const person = toClientSnapshot(client);
    const snapshot: VisitSnapshot = { ...person, ...visitFields };

    await VisitModel.create(
      [
        {
          _id: id,
          clientId: client._id,
          ...snapshot,
          purposes: purposes.map((p) => p.id),
          searchText: buildSearchText(person),
          createdBy: actor.userId,
        },
      ],
      { session },
    );

    await recordActivity({
      action: "create",
      entity: "visit",
      entityId: id,
      actor,
      subjectName: joinFullName(snapshot),
      subjectBirthDate: snapshot.birthDate,
      before: null,
      after: snapshot,
      changes: [...SNAPSHOT_FIELDS],
      session,
    });
  });

  return getById(id.toString());
}

export async function update(id: string, input: UpdateVisitInput, actor: Actor): Promise<PublicVisit> {
  const current = await findPopulated(id);
  const before = toSnapshot(current);

  const after: VisitSnapshot = {
    ...before,
    ...Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined)),
    purposes:
      input.purposes !== undefined ? await resolvePurposes(input.purposes, before.purposes) : before.purposes,
  } as VisitSnapshot;
  checkDates(after);

  const changes = diffFields(before, after);

  if (changes.length === 0) return toPublicVisit(current);

  await mongoose.connection.transaction(async (session) => {
    await VisitModel.updateOne(
      { _id: current._id, isDeleted: false },
      {
        $set: {
          ...after,
          purposes: after.purposes.map((p) => p.id),
          searchText: buildSearchText(after),
          updatedBy: actor.userId,
        },
      },
      { session },
    );

    await recordActivity({
      action: "update",
      entity: "visit",
      entityId: current._id,
      actor,
      subjectName: joinFullName(after),
      subjectBirthDate: after.birthDate,
      before,
      after,
      changes,
      session,
    });
  });

  return getById(id);
}

export async function remove(id: string, actor: Actor): Promise<void> {
  const current = await findPopulated(id);
  const before = toSnapshot(current);

  await mongoose.connection.transaction(async (session) => {
    await VisitModel.updateOne(
      { _id: current._id, isDeleted: false },
      { $set: { isDeleted: true, deletedAt: new Date(), deletedBy: actor.userId } },
      { session },
    );

    await recordActivity({
      action: "delete",
      entity: "visit",
      entityId: current._id,
      actor,
      subjectName: joinFullName(before),
      subjectBirthDate: before.birthDate,
      before,
      after: null,
      changes: [],
      session,
    });
  });
}
