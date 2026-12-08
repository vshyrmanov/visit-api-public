import type { Request, Response } from "express";
import { listActivities } from "../services/activity.service.js";
import type { ListActivitiesQuery } from "../validators/activity.schemas.js";

export async function list(_req: Request, res: Response): Promise<void> {
  const { page, limit } = res.locals.query as ListActivitiesQuery;
  res.json(await listActivities(page, limit));
}
