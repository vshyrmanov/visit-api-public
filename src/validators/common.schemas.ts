import { isValidObjectId } from "mongoose";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";
import { isRealDate, todayIso } from "../utils/dates.js";
import { CLIENT_EXTRA_FIELDS, type ClientExtraKey } from "../models/clientExtraFields.js";

function emptyToNull(value: unknown): unknown {
  return typeof value === "string" && value.trim() === "" ? null : value;
}

export function collapse(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess(emptyToNull, schema.nullable()).optional();
}

const NAME_PATTERN = /^\p{L}[\p{L}'’ʼ\- ]*$/u;

export const personName = z
  .string()
  .transform(collapse)
  .pipe(
    z
      .string()
      .min(1, "Обов'язкове поле")
      .max(60, "Максимум 60 символів")
      .regex(NAME_PATTERN, "Лише літери, апостроф, дефіс і пробіл"),
  );

export const isoDate = z.string().refine(isRealDate, "Невірна дата, очікується формат YYYY-MM-DD");

export const birthDate = isoDate
  .refine((v) => v >= "1900-01-01", "Дата народження занадто рання")
  .refine((v) => v <= todayIso(), "Дата народження не може бути в майбутньому");

export const eid = z.string().regex(/^\d{10}$/, "єАйді — рівно 10 цифр");

export const phone = z.string().transform((value, ctx) => {
  const parsed = parsePhoneNumberFromString(value);
  if (!parsed || !parsed.isValid()) {
    ctx.addIssue({ code: "custom", message: "Невірний номер телефону" });
    return z.NEVER;
  }
  return parsed.number;
});

export const objectId = z.string().refine(isValidObjectId, "Невірний ідентифікатор");

export const personShape = {
  lastName: personName,
  firstName: personName,
  middleName: optional(personName),
  birthDate,
  eid: optional(eid),
  phone: optional(phone),
};

export const personSchema = z.object(personShape);
export type PersonInput = z.infer<typeof personSchema>;

function extraField(maxLength: number) {
  return optional(
    z
      .string()
      .transform(collapse)
      .pipe(z.string().max(maxLength, `Максимум ${maxLength} символів`)),
  );
}

type ExtraFieldSchema = ReturnType<typeof extraField>;

export const clientExtraShape = Object.fromEntries(
  CLIENT_EXTRA_FIELDS.map((f) => [f.key, extraField(f.maxLength)]),
) as Record<ClientExtraKey, ExtraFieldSchema>;

export const newClientSchema = z.object({ ...personShape, ...clientExtraShape });

export type NewClientInput = z.infer<typeof newClientSchema>;
