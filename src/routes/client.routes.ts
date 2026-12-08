import { Router } from "express";
import * as clientController from "../controllers/client.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  listClientsQuerySchema,
  lookupClientsSchema,
  matchClientsQuerySchema,
  updateClientSchema,
} from "../validators/client.schemas.js";

export const clientRouter = Router();

const canWrite = requireRole("superadmin", "manager", "executor");

clientRouter.use(requireAuth);

clientRouter.get("/", validateQuery(listClientsQuerySchema), clientController.list);
clientRouter.post("/lookup", validateBody(lookupClientsSchema), clientController.lookup);
clientRouter.get("/match", canWrite, validateQuery(matchClientsQuerySchema), clientController.match);
clientRouter.get("/:id", clientController.getOne);
clientRouter.patch("/:id", canWrite, validateBody(updateClientSchema), clientController.update);
