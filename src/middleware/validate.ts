import type { RequestHandler } from "express";
import type { z } from "zod";
import { HttpError } from "../utils/HttpError.js";

export type FieldError = { field: string; message: string };

function toFieldErrors(error: z.ZodError): FieldError[] {
  return error.issues.map((issue) => ({
    field: issue.path.join(".") || "(body)",
    message: issue.message,
  }));
}

export function validateBody(schema: z.ZodType): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      next(
        new HttpError(400, "VALIDATION_ERROR", "Перевірте введені дані", toFieldErrors(result.error)),
      );
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateQuery(schema: z.ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);

    if (!result.success) {
      next(
        new HttpError(400, "VALIDATION_ERROR", "Невірні параметри запиту", toFieldErrors(result.error)),
      );
      return;
    }

    res.locals.query = result.data;
    next();
  };
}
