import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { isProd } from "../config/env.js";
import { HttpError } from "../utils/HttpError.js";

type ErrorBody = {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
};

function normalize(err: unknown): HttpError {
  if (err instanceof HttpError) return err;

  if (typeof err === "object" && err !== null && "type" in err && err.type === "entity.parse.failed") {
    return new HttpError(400, "INVALID_JSON", "Тіло запиту — невалідний JSON");
  }

  if (typeof err === "object" && err !== null && "code" in err && err.code === 11000) {
    return new HttpError(409, "DUPLICATE", "Такий запис уже існує");
  }

  if (err instanceof mongoose.Error.CastError) {
    return new HttpError(400, "INVALID_ID", "Невірний ідентифікатор");
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
    return new HttpError(400, "VALIDATION_ERROR", "Перевірте введені дані", details);
  }

  return new HttpError(500, "INTERNAL_ERROR", "Внутрішня помилка сервера");
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const httpError = normalize(err);

  if (httpError.status >= 500) {
    console.error(`[${req.method} ${req.originalUrl}]`, err);
  } else if (!isProd) {
    console.warn(`[${req.method} ${req.originalUrl}] ${httpError.status} ${httpError.code}`);
  }

  const body: ErrorBody = {
    error: {
      code: httpError.code,
      message: httpError.message,
      ...(httpError.details !== undefined && { details: httpError.details }),
    },
  };

  res.status(httpError.status).json(body);
};
