import type { Request, Response } from "express";
import { isDbConnected } from "../config/db.js";

export function health(_req: Request, res: Response): void {
  const db = isDbConnected();
  res.status(db ? 200 : 503).json({
    status: db ? "ok" : "degraded",
    db: db ? "up" : "down",
    uptimeSec: Math.round(process.uptime()),
  });
}
