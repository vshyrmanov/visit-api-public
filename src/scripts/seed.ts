import { env } from "../config/env.js";
import { connectDb, disconnectDb } from "../config/db.js";
import { UserModel } from "../models/user.model.js";
import { hashPassword } from "../services/auth.service.js";

async function seed() {
  const login = env.SEED_SUPERADMIN_LOGIN;
  const password = env.SEED_SUPERADMIN_PASSWORD;

  if (!password) {
    console.error("Задайте SEED_SUPERADMIN_PASSWORD у .env (мінімум 8 символів).");
    process.exitCode = 1;
    return;
  }

  await connectDb();
  try {
    const existing = await UserModel.findOne({ login });
    if (existing) {
      console.log(`Користувач "${login}" уже існує — нічого не змінено.`);
      return;
    }

    await UserModel.create({
      login,
      passwordHash: await hashPassword(password),
      role: "superadmin",
      fullName: env.SEED_SUPERADMIN_FULL_NAME,
    });
    console.log(`Створено superadmin: "${login}".`);
  } finally {
    await disconnectDb();
  }
}

seed().catch((err) => {
  console.error("Seed не вдався:", err);
  process.exitCode = 1;
});
