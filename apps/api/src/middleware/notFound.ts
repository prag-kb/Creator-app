import type { RequestHandler } from "express";
import { AppError } from "../lib/AppError.js";

export const notFound: RequestHandler = () => {
  throw new AppError(404, "NOT_FOUND", "Not found.");
};
