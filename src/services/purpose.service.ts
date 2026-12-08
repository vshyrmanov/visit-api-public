import { isValidObjectId } from "mongoose";
import {
  PurposeModel,
  toPublicPurpose,
  type PublicPurpose,
  type PurposeDocument,
} from "../models/purpose.model.js";
import { HttpError } from "../utils/HttpError.js";

const UK_COLLATION = { locale: "uk", strength: 2 } as const;

function notFound(): HttpError {
  return new HttpError(404, "PURPOSE_NOT_FOUND", "Мету не знайдено");
}

function alreadyExists(): HttpError {
  return new HttpError(409, "PURPOSE_EXISTS", "Така мета вже існує", [
    { field: "name", message: "Така мета вже існує" },
  ]);
}

function isDuplicateName(err: unknown): boolean {
  if (typeof err !== "object" || err === null) return false;
  const e = err as { code?: unknown; keyPattern?: Record<string, unknown> };
  return e.code === 11000 && e.keyPattern !== undefined && "name" in e.keyPattern;
}

async function nameTaken(name: string, exceptId?: PurposeDocument["_id"]): Promise<boolean> {
  const filter = exceptId
    ? { name, isArchived: false, _id: { $ne: exceptId } }
    : { name, isArchived: false };
  const found = await PurposeModel.findOne(filter).collation(UK_COLLATION).select("_id").lean();
  return found !== null;
}

async function findActive(id: string): Promise<PurposeDocument> {
  if (!isValidObjectId(id)) throw notFound();
  const purpose = await PurposeModel.findOne({ _id: id, isArchived: false });
  if (!purpose) throw notFound();
  return purpose;
}

export async function listActive(): Promise<PublicPurpose[]> {
  const purposes = await PurposeModel.find({ isArchived: false })
    .sort({ name: 1 })
    .collation(UK_COLLATION);
  return purposes.map(toPublicPurpose);
}

export async function create(name: string): Promise<PublicPurpose> {
  if (await nameTaken(name)) throw alreadyExists();
  try {
    return toPublicPurpose(await PurposeModel.create({ name }));
  } catch (err) {
    if (isDuplicateName(err)) throw alreadyExists();
    throw err;
  }
}

export async function rename(id: string, name: string): Promise<PublicPurpose> {
  const purpose = await findActive(id);
  if (purpose.name === name) return toPublicPurpose(purpose);

  if (await nameTaken(name, purpose._id)) throw alreadyExists();
  purpose.name = name;
  try {
    await purpose.save();
  } catch (err) {
    if (isDuplicateName(err)) throw alreadyExists();
    throw err;
  }
  return toPublicPurpose(purpose);
}

export async function archive(id: string): Promise<void> {
  const purpose = await findActive(id);
  purpose.isArchived = true;
  purpose.archivedAt = new Date();
  await purpose.save();
}
