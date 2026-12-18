import type { ErrorCode } from "@purplemerit/shared";

export class AppError extends Error {
  constructor(
    public status: number,
    public code: ErrorCode,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "AppError";
  }
}
