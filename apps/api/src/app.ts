import express, { type Express } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { apiRouter } from "./modules/index.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

export function createApp(): Express {
  const app = express();


  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api", apiRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
