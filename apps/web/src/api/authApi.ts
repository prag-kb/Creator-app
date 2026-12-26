
import { apiRequest } from "@/lib/apiRequest";
import { auth } from "./Url";

export type AccountLookup = { email: string; exists: boolean };

export function lookupAccount(email: string): Promise<AccountLookup> {
  return apiRequest<AccountLookup>(auth.lookup, { method: "POST", json: { email } });
}

export async function logIn(values: { email: string; password: string }): Promise<{ email: string }> {
  await apiRequest(auth.login, { method: "POST", json: values });
  return { email: values.email };
}

export async function registerAccount(values: { email: string; password: string }): Promise<{ email: string }> {
  await apiRequest(auth.register, { method: "POST", json: values });
  return { email: values.email };
}

export function logOut() {
  return apiRequest<void>(auth.logout, { method: "POST" });
}

export function sendOtp(target: string): Promise<{ target: string }> {
  return apiRequest<{ target: string }>(auth.sendOtp, { method: "POST", json: { phone: target } });
}

export async function verifyOtp(target: string, code: string): Promise<{ target: string }> {
  await apiRequest(auth.verifyOtp, { method: "POST", json: { phone: target, code } });
  return { target };
}

export function requestPasswordReset(email: string): Promise<{ email: string }> {
  return apiRequest<{ email: string }>(auth.forgotPassword, { method: "POST", json: { email } });
}
