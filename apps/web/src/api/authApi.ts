/** Auth API calls, used through `useFetch`. Each throws `Error(code)` on failure (see `apiRequest`). */

import { apiRequest } from "@/lib/apiRequest";

export type AccountLookup = { email: string; exists: boolean };

/** POST /api/auth/lookup — does an account exist for this email? (3a -> 3b or 3c) */
export function lookupAccount(email: string): Promise<AccountLookup> {
  return apiRequest<AccountLookup>("/api/auth/lookup", { method: "POST", json: { email } });
}

/** POST /api/auth/login — rejects when the password is wrong. (3b -> 3f) */
export async function logIn(values: { email: string; password: string }): Promise<{ email: string }> {
  await apiRequest("/api/auth/login", { method: "POST", json: values });
  return { email: values.email };
}

/** POST /api/auth/register — create the account. (3c -> 3f) */
export async function registerAccount(values: { email: string; password: string }): Promise<{ email: string }> {
  await apiRequest("/api/auth/register", { method: "POST", json: values });
  return { email: values.email };
}

/** POST /api/auth/otp/send — send a 6-digit code to a phone number. (3a-phone -> 3e, and 3e resend) */
export function sendOtp(target: string): Promise<{ target: string }> {
  return apiRequest<{ target: string }>("/api/auth/otp/send", { method: "POST", json: { phone: target } });
}

/** POST /api/auth/otp/verify — check the code. Rejects when it doesn't match. */
export async function verifyOtp(target: string, code: string): Promise<{ target: string }> {
  await apiRequest("/api/auth/otp/verify", { method: "POST", json: { phone: target, code } });
  return { target };
}

/** POST /api/auth/password/forgot — email a reset link. (3b-r1 -> 3b-r2) */
export function requestPasswordReset(email: string): Promise<{ email: string }> {
  return apiRequest<{ email: string }>("/api/auth/password/forgot", { method: "POST", json: { email } });
}
