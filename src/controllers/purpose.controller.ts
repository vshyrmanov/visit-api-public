import type { Request, Response } from "express";
import * as purposeService from "../services/purpose.service.js";
import type { PurposeInput } from "../validators/purpose.schemas.js";

type WithId = Request<{ id: string }>;

export async function list(_req: Request, res: Response): Promise<void> {
  res.json({ purposes: await purposeService.listActive() });
}

export async function create(req: Request, res: Response): Promise<void> {
  const { name } = req.body as PurposeInput;
  res.status(201).json({ purpose: await purposeService.create(name) });
}

export async function rename(req: WithId, res: Response): Promise<void> {
  const { name } = req.body as PurposeInput;
  res.json({ purpose: await purposeService.rename(req.params.id, name) });
}

export async function remove(req: WithId, res: Response): Promise<void> {
  await purposeService.archive(req.params.id);
  res.status(204).end();
}
