import { z } from "zod";

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  PORT: z.coerce.number().int().positive().default(4000),

  CORS_ORIGIN: z.string().url().default("http://localhost:5173"),

  TRUST_PROXY: z.coerce.number().int().min(0).default(1),

  PROTECTED_LOGINS: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((login) => login.trim().toLowerCase())
        .filter(Boolean),
    ),

  MONGODB_URI: z.string().min(1, "MONGODB_URI не заданий"),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET має бути не коротшим за 32 символи"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET має бути не коротшим за 32 символи"),

  JWT_ACCESS_TTL_SEC: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL_SEC: z.coerce.number().int().positive().default(604_800),

  SEED_SUPERADMIN_LOGIN: z.string().trim().toLowerCase().min(3).default("superadmin"),
  SEED_SUPERADMIN_PASSWORD: z.string().min(8).optional(),
  SEED_SUPERADMIN_FULL_NAME: z.string().trim().min(2).default("Суперадміністратор"),
});

export type Env = z.infer<typeof EnvSchema>;

function loadEnv(): Env {
  const result = EnvSchema.safeParse(process.env);

  if (!result.success) {
    const lines = result.error.issues.map(
      (issue) => `  • ${issue.path.join(".") || "(root)"}: ${issue.message}`,
    );
    console.error(`\nНевірна конфігурація .env:\n${lines.join("\n")}\n`);
    process.exit(1);
  }

  if (result.data.JWT_ACCESS_SECRET === result.data.JWT_REFRESH_SECRET) {
    console.error("\nJWT_ACCESS_SECRET і JWT_REFRESH_SECRET мають бути різними.\n");
    process.exit(1);
  }

  return result.data;
}

export const env = loadEnv();
export const isProd = env.NODE_ENV === "production";
