import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { ROLES, type Role } from "../models/user.model.js";
import { HttpError } from "../utils/HttpError.js";

const ALGORITHM = "HS256" as const;

export type AccessPayload = { sub: string; role: Role };
export type RefreshPayload = { sub: string; ver: number };

const accessPayloadSchema = z.object({ sub: z.string(), role: z.enum(ROLES) });
const refreshPayloadSchema = z.object({ sub: z.string(), ver: z.number().int() });

export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.JWT_ACCESS_TTL_SEC,
  });
}

export function signRefreshToken(payload: RefreshPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    algorithm: ALGORITHM,
    expiresIn: env.JWT_REFRESH_TTL_SEC,
  });
}

function verify<T>(token: string, secret: string, schema: z.ZodType<T>): T {
  let decoded: unknown;
  try {
    decoded = jwt.verify(token, secret, { algorithms: [ALGORITHM] });
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      throw new HttpError(401, "TOKEN_EXPIRED", "Термін дії токена минув");
    }
    throw new HttpError(401, "TOKEN_INVALID", "Недійсний токен");
  }

  const parsed = schema.safeParse(decoded);
  if (!parsed.success) {
    throw new HttpError(401, "TOKEN_INVALID", "Недійсний формат токена");
  }
  return parsed.data;
}

export function verifyAccessToken(token: string): AccessPayload {
  return verify(token, env.JWT_ACCESS_SECRET, accessPayloadSchema);
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return verify(token, env.JWT_REFRESH_SECRET, refreshPayloadSchema);
}
