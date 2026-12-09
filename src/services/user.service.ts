import { Types, isValidObjectId } from "mongoose";
import {
  UserModel,
  toManagedUser,
  type ManagedUser,
  type UserDocument,
} from "../models/user.model.js";
import type { CreateUserInput, UpdateUserInput } from "../validators/user.schemas.js";
import { hashPassword } from "./auth.service.js";
import { HttpError } from "../utils/HttpError.js";
import { env } from "../config/env.js";

const MANAGED = { isActive: true, role: { $ne: "superadmin" } } as const;

function notFound(): HttpError {
  return new HttpError(404, "USER_NOT_FOUND", "Користувача не знайдено");
}

function loginTaken(): HttpError {
  return new HttpError(409, "LOGIN_TAKEN", "Цей логін уже зайнятий", [
    { field: "login", message: "Цей логін уже зайнятий" },
  ]);
}

function assertNotProtected(user: UserDocument): void {
  if (env.PROTECTED_LOGINS.includes(user.login)) {
    throw new HttpError(403, "USER_PROTECTED", "Демо-акаунт не можна змінювати або деактивувати");
  }
}

function isDuplicateKey(err: unknown): boolean {
  if (typeof err === "object" && err === null) return false;
  const e = err as {code?: unknown; keyPattern?: Record<string, unknown>};
  return e.code === 11000 && e.keyPattern !== undefined && "login" in e.keyPattern;
}

async function findManaged(id: string): Promise<UserDocument> {
  if (!isValidObjectId(id)) throw notFound();
  const user = await UserModel.findOne({ _id: id, ...MANAGED });
  if (!user) throw notFound();
  return user;
}

export async function list(): Promise<ManagedUser[]> {
  const users = await UserModel.find(MANAGED).sort({ fullName: 1 }).collation({ locale: "uk" });
  return users.map(toManagedUser);
}

export async function getById(id: string): Promise<ManagedUser> {
  return toManagedUser(await findManaged(id));
}

export async function create(input: CreateUserInput): Promise<ManagedUser> {
  if (await UserModel.exists({ login: input.login })) throw loginTaken();

  try {
    const user = await UserModel.create({
      login: input.login,
      passwordHash: await hashPassword(input.password),
      role: input.role,
      fullName: input.fullName,
      position: input.position,
    });
    return toManagedUser(user);
  } catch (err) {
    if (isDuplicateKey(err)) throw loginTaken();
    throw err;
  }
}

export async function update(id: string, input: UpdateUserInput): Promise<ManagedUser> {
  const user = await findManaged(id);
  assertNotProtected(user);

  let revokeSessions = false;

  if (input.login !== undefined && input.login !== user.login) {
    if (await UserModel.exists({ login: input.login, _id: { $ne: user._id } })) throw loginTaken();
    user.login = input.login;
  }

  if (input.password !== undefined) {
    user.passwordHash = await hashPassword(input.password);
    revokeSessions = true;
  }

  if (input.role !== undefined && input.role !== user.role) {
    user.role = input.role;
    revokeSessions = true;
  }

  if (input.fullName !== undefined) user.fullName = input.fullName;
  if (input.position !== undefined) user.position = input.position;

  if (revokeSessions) user.tokenVersion += 1;

  try {
    await user.save();
  } catch (err) {
    if (isDuplicateKey(err)) throw loginTaken();
    throw err;
  }
  return toManagedUser(user);
}

export async function deactivate(id: string, actorId: string): Promise<void> {
  const user = await findManaged(id);
  assertNotProtected(user);

  user.isActive = false;
  user.deactivatedAt = new Date();
  user.deactivatedBy = new Types.ObjectId(actorId);
  user.tokenVersion += 1;

  await user.save();
}
