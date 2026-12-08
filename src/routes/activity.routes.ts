import { Router } from "express";
import * as activityController from "../controllers/activity.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { validateQuery } from "../middleware/validate.js";
import { listActivitiesQuerySchema } from "../validators/activity.schemas.js";

export const activityRouter = Router();

activityRouter.use(requireAuth, requireRole("superadmin"));

activityRouter.get("/", validateQuery(listActivitiesQuerySchema), activityController.list);
