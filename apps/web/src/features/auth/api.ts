/**
 * Auth calls. MOCKED until the Express API exists; each function keeps the shape of the
 * real endpoint so only the body changes later.
 */

/** Emails treated as existing accounts. Figma uses aanya@example.com for 3b. */
const DEMO_EXISTING_ACCOUNTS = new Set(["aanya@example.com"]);

/** POST /api/auth/lookup — does an account exist for this email? (3a -> 3b or 3c) */
export async function lookupAccount(email: string): Promise<{ exists: boolean }> {
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { exists: DEMO_EXISTING_ACCOUNTS.has(email.toLowerCase()) };
}
