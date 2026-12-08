import { Router } from "express";
import * as visitController from "../controllers/visit.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { validateBody, validateQuery } from "../middleware/validate.js";
import {
  createVisitSchema,
  listVisitsQuerySchema,
  updateVisitSchema,
} from "../validators/visit.schemas.js";

export const visitRouter = Router();

const canWrite = requireRole("superadmin", "manager", "executor");

visitRouter.use(requireAuth);

visitRouter.get("/", validateQuery(listVisitsQuerySchema), visitController.list);
visitRouter.post("/", canWrite, validateBody(createVisitSchema), visitController.create);
visitRouter.get("/:id", visitController.getOne);
visitRouter.patch("/:id", canWrite, validateBody(updateVisitSchema), visitController.update);
visitRouter.delete("/:id", canWrite, visitController.remove);
