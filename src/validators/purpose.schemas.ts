import { z } from "zod";

const name = z
  .string()
  .transform((value) => value.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1, "Введіть назву").max(100, "Назва — максимум 100 символів"));

export const purposeSchema = z.object({ name });

export type PurposeInput = z.infer<typeof purposeSchema>;
