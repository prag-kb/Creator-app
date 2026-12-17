/**
 * Auth API calls, used through `useFetch`. MOCKED until the Express API exists: each
 * function already has the real endpoint's shape, so only its body changes later.
 */

export type AccountLookup = { email: string; exists: boolean };

/** Emails treated as existing accounts. Figma uses aanya@example.com for 3b. */
const DEMO_EXISTING_ACCOUNTS = new Set(["aanya@example.com"]);

const MOCK_LATENCY_MS = 300;

function mockDelay() {
  return new Promise((resolve) => setTimeout(resolve, MOCK_LATENCY_MS));
}

/** POST /api/auth/password/forgot — email a reset link. (3b-r1 -> 3b-r2) */
export async function requestPasswordReset(email: string): Promise<{ email: string }> {
  await mockDelay();
  return { email };
}

/** POST /api/auth/lookup — does an account exist for this email? (3a -> 3b or 3c) */
export async function lookupAccount(email: string): Promise<AccountLookup> {
  await mockDelay();
  return { email, exists: DEMO_EXISTING_ACCOUNTS.has(email.toLowerCase()) };
}
