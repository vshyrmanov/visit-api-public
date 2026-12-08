import { Router } from "express";
import * as purposeController from "../controllers/purpose.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { validateBody } from "../middleware/validate.js";
import { purposeSchema } from "../validators/purpose.schemas.js";

export const purposeRouter = Router();

const canManage = requireRole("superadmin", "manager");

purposeRouter.use(requireAuth);

purposeRouter.get("/", purposeController.list);
purposeRouter.post("/", canManage, validateBody(purposeSchema), purposeController.create);
purposeRouter.patch("/:id", canManage, validateBody(purposeSchema), purposeController.rename);
purposeRouter.delete("/:id", canManage, purposeController.remove);
