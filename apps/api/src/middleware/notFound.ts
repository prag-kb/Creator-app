import { AppError } from "../lib/AppError.js";

export function notFound() {
  throw new AppError(404, "NOT_FOUND", "Not found.");
}
