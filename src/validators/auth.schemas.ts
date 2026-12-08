import { z } from "zod";

export const loginSchema = z.object({
  login: z
    .string({ error: "Логін має бути рядком" })
    .trim()
    .toLowerCase()
    .min(1, "Введіть логін")
    .max(64, "Логін задовгий"),
  password: z
    .string({ error: "Пароль має бути рядком" })
    .min(1, "Введіть пароль")
    .max(128, "Пароль задовгий"),
});

export type LoginInput = z.infer<typeof loginSchema>;
