import type { Request, Response } from "express";
import * as userService from "../services/user.service.js";
import type { CreateUserInput, UpdateUserInput } from "../validators/user.schemas.js";

type WithId = Request<{ id: string }>;

export async function list(_req: Request, res: Response): Promise<void> {
  const users = await userService.list();
  res.json({ users });
}

export async function getOne(req: WithId, res: Response): Promise<void> {
  const user = await userService.getById(req.params.id);
  res.json({ user });
}

export async function create(req: Request, res: Response): Promise<void> {
  const user = await userService.create(req.body as CreateUserInput);
  res.status(201).json({ user });
}

export async function update(req: WithId, res: Response): Promise<void> {
  const user = await userService.update(req.params.id, req.body as UpdateUserInput);
  res.json({ user });
}

export async function remove(req: WithId, res: Response): Promise<void> {
  await userService.deactivate(req.params.id, req.auth!.userId);
  res.status(204).end();
}
