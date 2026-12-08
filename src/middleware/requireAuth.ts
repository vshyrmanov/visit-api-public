import type { RequestHandler } from "express";
import { UserModel, type Role } from "../models/user.model.js";
import { verifyAccessToken } from "../services/token.service.js";
import { ACCESS_COOKIE, readCookie } from "../utils/cookies.js";
import { HttpError } from "../utils/HttpError.js";

export const requireAuth: RequestHandler = async (req, _res, next) => {
  const token = readCookie(req, ACCESS_COOKIE);
  if (!token) {
    next(new HttpError(401, "UNAUTHENTICATED", "Потрібна авторизація"));
    return;
  }

  const payload = verifyAccessToken(token);

  const user = await UserModel.findById(payload.sub).select("role isActive fullName login").lean();
  if (!user || !user.isActive) {
    next(new HttpError(401, "SESSION_REVOKED", "Сесія завершена, увійдіть знову"));
    return;
  }

  req.auth = {
    userId: payload.sub,
    role: user.role as Role,
    fullName: user.fullName ?? "",
    login: user.login,
  };
  next();
};
