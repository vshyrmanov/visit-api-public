import type { Request, Response } from "express";
import * as visitService from "../services/visit.service.js";
import type { Actor } from "../services/activity.service.js";
import type {
  CreateVisitInput,
  ListVisitsQuery,
  UpdateVisitInput,
} from "../validators/visit.schemas.js";

type WithId = Request<{ id: string }>;

function actorOf(req: Request): Actor {
  return req.auth!;
}

export async function list(_req: Request, res: Response): Promise<void> {
  const query = res.locals.query as ListVisitsQuery;
  res.json(await visitService.list(query));
}

export async function getOne(req: WithId, res: Response): Promise<void> {
  res.json({ visit: await visitService.getById(req.params.id) });
}

export async function create(req: Request, res: Response): Promise<void> {
  const visit = await visitService.create(req.body as CreateVisitInput, actorOf(req));
  res.status(201).json({ visit });
}

export async function update(req: WithId, res: Response): Promise<void> {
  const visit = await visitService.update(req.params.id, req.body as UpdateVisitInput, actorOf(req));
  res.json({ visit });
}

export async function remove(req: WithId, res: Response): Promise<void> {
  await visitService.remove(req.params.id, actorOf(req));
  res.status(204).end();
}
