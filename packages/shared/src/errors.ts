export const ERROR_CODES = [
  "VALIDATION_FAILED",
  "UNAUTHENTICATED",
  "EMAIL_TAKEN",
  "INCORRECT_PASSWORD",
  "OTP_MISMATCH",
  "OTP_EXPIRED",
  "OTP_TOO_MANY_ATTEMPTS",
  "OTP_COOLDOWN",
  "RATE_LIMITED",
  "USERNAME_TAKEN",
  "AVATAR_REQUIRED",
  "AVATAR_TOO_LARGE",
  "AVATAR_WRONG_TYPE",
  "BOOKING_STATUS_CONFLICT",
  "NOT_FOUND",
  "INTERNAL",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export type ApiErrorBody = { error: { code: ErrorCode; message: string } };
