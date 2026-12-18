import express, { type Express } from "express";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import { apiRouter } from "./modules/index.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

export function createApp(): Express {
  const app = express();

  // Trust proxy: OFF on purpose for the demo.
  // Behind Vercel, req.ip is the proxy's address unless Express trusts X-Forwarded-For.
  // The right hop count must be read from req.ips on the live deploy; a wrong number lets clients
  // spoof their IP. While off, all visitors share one rate limit (stricter, never looser).
  // app.set("trust proxy", 1);

  app.use(helmet());
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/api", apiRouter);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

export default createApp();
