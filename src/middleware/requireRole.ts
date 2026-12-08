import type { RequestHandler } from "express";
import type { Role } from "../models/user.model.js";
import { HttpError } from "../utils/HttpError.js";

export function requireRole(...allowed: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.auth) {
      next(new HttpError(401, "UNAUTHENTICATED", "Потрібна авторизація"));
      return;
    }
    if (!allowed.includes(req.auth.role)) {
      next(new HttpError(403, "FORBIDDEN", "Недостатньо прав"));
      return;
    }
    next();
  };
}
