import type { Request, Response } from "express";
import * as authService from "../services/auth.service.js";
import type { LoginInput } from "../validators/auth.schemas.js";
import {
  REFRESH_COOKIE,
  clearAuthCookies,
  readCookie,
  setAuthCookies,
} from "../utils/cookies.js";
import { HttpError } from "../utils/HttpError.js";

export async function login(req: Request, res: Response): Promise<void> {
  const { login, password } = req.body as LoginInput;

  const { user, tokens } = await authService.signIn(login, password);
  setAuthCookies(res, tokens);
  res.json({ user });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = readCookie(req, REFRESH_COOKIE);
  if (!token) {
    throw new HttpError(401, "UNAUTHENTICATED", "Потрібна авторизація");
  }

  try {
    const { user, tokens } = await authService.refresh(token);
    setAuthCookies(res, tokens);
    res.json({ user });
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
}

export async function logout(req: Request, res: Response): Promise<void> {
  await authService.signOut(readCookie(req, REFRESH_COOKIE));
  clearAuthCookies(res);
  res.status(204).end();
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await authService.getCurrentUser(req.auth!.userId);
  res.json({ user });
}
