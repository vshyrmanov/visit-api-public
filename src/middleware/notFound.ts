import type { RequestHandler } from "express";
import { HttpError } from "../utils/HttpError.js";

export const notFound: RequestHandler = (req, _res, next) => {
  next(new HttpError(404, "NOT_FOUND", `Маршрут ${req.method} ${req.originalUrl} не існує`));
};
