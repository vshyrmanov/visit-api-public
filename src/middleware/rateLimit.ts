import { rateLimit } from "express-rate-limit";
import { HttpError } from "../utils/HttpError.js";

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, _res, next) => {
    next(new HttpError(429, "TOO_MANY_ATTEMPTS", "Забагато спроб входу. Спробуйте пізніше"));
  },
});
