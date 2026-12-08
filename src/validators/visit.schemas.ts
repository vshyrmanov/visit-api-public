import { z } from "zod";
import { VISIT_STATUSES } from "../models/visit.model.js";
import { isoDate, newClientSchema, objectId, optional } from "./common.schemas.js";

const visitDate = isoDate.refine(
  (v) => v >= "2000-01-01" && v <= "2100-12-31",
  "Дата візиту поза допустимим діапазоном",
);

const receiveDate = isoDate.refine(
  (v) => v >= "2000-01-01" && v <= "2100-12-31",
  "Дата отримання поза допустимим діапазоном",
);

const purposes = z
  .array(objectId)
  .min(1, "Оберіть хоча б одну мету")
  .max(20, "Забагато цілей")
  .refine((ids) => new Set(ids).size === ids.length, "Мета повторюється");

const notes = z
  .string()
  .transform((v) => v.trim())
  .pipe(z.string().max(1000, "Максимум 1000 символів"));

const visitShape = {
  visitDate,
  purposes,
  receiveDate: optional(receiveDate),
  status: z.enum(VISIT_STATUSES, { error: "Невідомий статус" }),
  notes: optional(notes),
};

export const createVisitSchema = z
  .object({
    ...visitShape,
    status: visitShape.status.default("in_progress"),
    clientId: objectId.optional(),
    client: newClientSchema.optional(),
  })
  .refine((data) => Boolean(data.clientId) !== Boolean(data.client), {
    message: "Потрібен або clientId, або дані нового клієнта",
    path: ["client"],
  });

export const updateVisitSchema = z
  .object(visitShape)
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Нема полів для оновлення",
  });

export type CreateVisitInput = z.infer<typeof createVisitSchema>;
export type UpdateVisitInput = z.infer<typeof updateVisitSchema>;

export const VISIT_SORTS = ["visitDate", "receiveDate", "name", "createdAt"] as const;
export type VisitSort = (typeof VISIT_SORTS)[number];

export const listVisitsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  q: z.string().trim().max(100).optional(),
  sort: z.enum(VISIT_SORTS).default("visitDate"),
  order: z.enum(["asc", "desc"]).default("desc"),
  clientId: objectId.optional(),
});

export type ListVisitsQuery = z.infer<typeof listVisitsQuerySchema>;
