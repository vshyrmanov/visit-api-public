import { z } from "zod";
import { birthDate, clientExtraShape, eid, personName, personShape } from "./common.schemas.js";

export const updateClientSchema = z
  .object({ ...personShape, ...clientExtraShape })
  .partial()
  .refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: "Нема полів для оновлення",
  });

export type UpdateClientInput = z.infer<typeof updateClientSchema>;

export const listClientsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(30),
  q: z.string().trim().max(100).optional(),
});

export type ListClientsQuery = z.infer<typeof listClientsQuerySchema>;

export const matchClientsQuerySchema = z.object({
  eid: eid.optional().catch(undefined),
  lastName: z.string().trim().max(60).optional(),
  firstName: z.string().trim().max(60).optional(),
  birthDate: birthDate.optional().catch(undefined),
});

export type MatchClientsQuery = z.infer<typeof matchClientsQuerySchema>;

const lookupKeySchema = z.object({
  eid: eid.nullish().catch(null),
  lastName: personName,
  firstName: personName,
  birthDate,
});

export const lookupClientsSchema = z.object({
  keys: z.array(lookupKeySchema).min(1, "Порожній список").max(50, "Максимум 50 ключів за раз"),
});

export type LookupKey = z.infer<typeof lookupKeySchema>;
export type LookupClientsInput = z.infer<typeof lookupClientsSchema>;
