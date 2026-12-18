import { Router } from "express";
import { authRouter } from "./auth/index.js";
import { profileRouter } from "./profile/profile.routes.js";
import { siteRouter } from "./site/site.routes.js";
import { meRouter } from "./me/me.routes.js";

export const apiRouter = Router();

apiRouter.use(authRouter);
apiRouter.use(profileRouter);
apiRouter.use(siteRouter);
apiRouter.use(meRouter);
