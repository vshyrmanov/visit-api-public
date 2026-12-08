import bcrypt from "bcryptjs";
import {
  UserModel,
  toPublicUser,
  type PublicUser,
  type Role,
  type UserDocument,
} from "../models/user.model.js";
import { HttpError } from "../utils/HttpError.js";
import type { TokenPair } from "../utils/cookies.js";
import {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from "./token.service.js";

export const BCRYPT_ROUNDS = 12;

const DUMMY_HASH = bcrypt.hashSync("timing-attack-guard", BCRYPT_ROUNDS);

export type AuthResult = {
  user: PublicUser;
  tokens: TokenPair;
};

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

function issueTokens(user: Pick<UserDocument, "_id" | "role" | "tokenVersion">): TokenPair {
  const sub = user._id.toString();
  return {
    accessToken: signAccessToken({ sub, role: user.role as Role }),
    refreshToken: signRefreshToken({ sub, ver: user.tokenVersion }),
  };
}

export async function signIn(login: string, password: string): Promise<AuthResult> {
  const user = await UserModel.findOne({ login }).select("+passwordHash");

  const passwordOk = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !passwordOk || !user.isActive) {
    throw new HttpError(401, "INVALID_CREDENTIALS", "Невірний логін або пароль");
  }

  return { user: toPublicUser(user), tokens: issueTokens(user) };
}

export async function refresh(refreshToken: string): Promise<AuthResult> {
  const payload = verifyRefreshToken(refreshToken);
  const user = await UserModel.findById(payload.sub);

  if (!user || !user.isActive || user.tokenVersion !== payload.ver) {
    throw new HttpError(401, "SESSION_REVOKED", "Сесія завершена, увійдіть знову");
  }

  return { user: toPublicUser(user), tokens: issueTokens(user) };
}

export async function signOut(refreshToken: string | null): Promise<void> {
  if (!refreshToken) return;

  try {
    const payload = verifyRefreshToken(refreshToken);
    await UserModel.updateOne({ _id: payload.sub }, { $inc: { tokenVersion: 1 } });
  } catch {
  }
}

export async function getCurrentUser(userId: string): Promise<PublicUser> {
  const user = await UserModel.findById(userId);
  if (!user || !user.isActive) {
    throw new HttpError(401, "SESSION_REVOKED", "Сесія завершена, увійдіть знову");
  }
  return toPublicUser(user);
}
