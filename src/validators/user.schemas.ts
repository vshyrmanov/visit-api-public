import { z } from "zod";
import { ASSIGNABLE_ROLES } from "../models/user.model.js";

const login = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Логін — мінімум 3 символи")
  .max(64, "Логін — максимум 64 символи")
  .regex(/^[a-z0-9._-]+$/, "Логін: латинські літери, цифри, крапка, дефіс, підкреслення");

const password = z
  .string()
  .min(8, "Пароль — мінімум 8 символів")
  .max(128, "Пароль — максимум 128 символів");

const role = z.enum(ASSIGNABLE_ROLES, { error: "Недопустима роль" });

const fullName = z
  .string()
  .trim()
  .min(2, "Введіть ПІБ")
  .max(150, "ПІБ — максимум 150 символів");

const position = z
  .string()
  .trim()
  .min(1, "Введіть посаду")
  .max(100, "Посада — максимум 100 символів");

export const createUserSchema = z.object({
  login,
  password,
  role,
  fullName,
  position,
});

export const updateUserSchema = createUserSchema
  .partial()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "Нема полів для оновлення",
  });

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
