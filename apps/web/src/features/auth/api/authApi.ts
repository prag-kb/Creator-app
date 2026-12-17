/**
 * Auth API calls, used through `useFetch`. PLUGS: MOCKED until the Express API exists: each
 * function already has the real endpoint's shape, so only its body changes later.
 */

export type AccountLookup = { email: string; exists: boolean };

/** Emails treated as existing accounts. Figma uses aanya@example.com for 3b. */
const DEMO_EXISTING_ACCOUNTS = new Set(["aanya@example.com"]);

/** Password the mock accepts for the existing demo account (Figma doesn't show one). */
const DEMO_PASSWORD = "Creator@123";

/** The code Figma's 3e Filled frame shows (4 8 2 9 1 6); the mock accepts only this one. */
const DEMO_OTP = "482916";

const MOCK_LATENCY_MS = 300;

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
}

/** PLUG — POST /api/auth/lookup — does an account exist for this email? (3a -> 3b or 3c) */
export async function lookupAccount(email: string): Promise<AccountLookup> {
  await mockDelay();
  return { email, exists: DEMO_EXISTING_ACCOUNTS.has(email.toLowerCase()) };
}

/** PLUG — POST /api/auth/login — rejects when the password is wrong. (3b -> 3f) */
export async function logIn(values: { email: string; password: string }): Promise<{ email: string }> {
  await mockDelay();
  if (values.password !== DEMO_PASSWORD) throw new Error("INCORRECT_PASSWORD");
  return { email: values.email };
}

/** PLUG — POST /api/auth/register — create the account. (3c -> 3f) */
export async function registerAccount(values: { email: string; password: string }): Promise<{ email: string }> {
  await mockDelay();
  return { email: values.email };
}

/** PLUG — POST /api/auth/otp/send — send a 6-digit code to a phone number. (3a-phone -> 3e, and 3e resend) */
export async function sendOtp(target: string): Promise<{ target: string }> {
  await mockDelay();
  return { target };
}

/** PLUG — POST /api/auth/otp/verify — check the code. Rejects when it doesn't match. */
export async function verifyOtp(target: string, code: string): Promise<{ target: string }> {
  await mockDelay();
  if (code !== DEMO_OTP) throw new Error("OTP_MISMATCH");
  return { target };
}

/** PLUG — POST /api/auth/password/forgot — email a reset link. (3b-r1 -> 3b-r2) */
export async function requestPasswordReset(email: string): Promise<{ email: string }> {
  await mockDelay();
  return { email };
}
