import { generateToken, sha256 } from "../../../lib/crypto.js";
import { SESSION_TTL_MS } from "../../../lib/sessionCookie.js";
import { deleteSession, findSession, saveSession } from "./session.repository.js";

// The browser gets the token. The database keeps only its hash,
// so a leaked database can't be used to sign in.

export async function startSession(userId: string) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);
  await saveSession(userId, sha256(token), expiresAt);
  return { token, expiresAt };
}

export async function findSessionUserId(token: string) {
  const session = await findSession(sha256(token), new Date());
  return session ? session.userId : null;
}

export async function endSession(token: string) {
  await deleteSession(sha256(token));
}
