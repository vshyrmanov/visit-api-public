import { Router } from "express";
import { activityRouter } from "./activity.routes.js";
import { authRouter } from "./auth.routes.js";
import { clientRouter } from "./client.routes.js";
import { healthRouter } from "./health.routes.js";
import { purposeRouter } from "./purpose.routes.js";
import { userRouter } from "./user.routes.js";
import { visitRouter } from "./visit.routes.js";

export const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/purposes", purposeRouter);
apiRouter.use("/visits", visitRouter);
apiRouter.use("/clients", clientRouter);
apiRouter.use("/activities", activityRouter);
