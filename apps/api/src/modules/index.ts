import { Router } from "express";
import { authRouter } from "./auth/index.js";
import { profileRouter } from "./profile/profile.routes.js";
import { siteRouter } from "./site/site.routes.js";
import { meRouter } from "./me/me.routes.js";
import { availabilityRouter } from "./availability/availability.routes.js";
import { bookingsRouter } from "./bookings/bookings.routes.js";
import { eventsRouter } from "./events/events.routes.js";
import { agentRouter } from "./agent/agent.routes.js";
import { documentsRouter } from "./documents/documents.routes.js";

export const apiRouter = Router();

apiRouter.use(authRouter);
apiRouter.use(profileRouter);
apiRouter.use(siteRouter);
apiRouter.use(meRouter);
apiRouter.use(availabilityRouter);
apiRouter.use(bookingsRouter);
apiRouter.use(eventsRouter);
apiRouter.use(documentsRouter);
apiRouter.use(agentRouter);
