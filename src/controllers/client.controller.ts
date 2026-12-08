import type { Request, Response } from "express";
import * as clientService from "../services/client.service.js";
import type {
  ListClientsQuery,
  LookupClientsInput,
  MatchClientsQuery,
  UpdateClientInput,
} from "../validators/client.schemas.js";

type WithId = Request<{ id: string }>;

export async function list(_req: Request, res: Response): Promise<void> {
  res.json(await clientService.list(res.locals.query as ListClientsQuery));
}

export async function match(_req: Request, res: Response): Promise<void> {
  res.json({ matches: await clientService.match(res.locals.query as MatchClientsQuery) });
}

export async function lookup(req: Request, res: Response): Promise<void> {
  const { keys } = req.body as LookupClientsInput;
  res.json({ results: await clientService.lookup(keys) });
}

export async function getOne(req: WithId, res: Response): Promise<void> {
  res.json({ client: await clientService.getById(req.params.id) });
}

export async function update(req: WithId, res: Response): Promise<void> {
  const client = await clientService.update(req.params.id, req.body as UpdateClientInput, req.auth!);
  res.json({ client });
}
