import { Router } from "express";
import * as userController from "../controllers/user.controller.js";
import { requireAuth } from "../middleware/requireAuth.js";
import { requireRole } from "../middleware/requireRole.js";
import { validateBody } from "../middleware/validate.js";
import { createUserSchema, updateUserSchema } from "../validators/user.schemas.js";

export const userRouter = Router();

userRouter.use(requireAuth, requireRole("superadmin"));

userRouter.get("/", userController.list);
userRouter.post("/", validateBody(createUserSchema), userController.create);
userRouter.get("/:id", userController.getOne);
userRouter.patch("/:id", validateBody(updateUserSchema), userController.update);
userRouter.delete("/:id", userController.remove);
