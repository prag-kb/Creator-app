import { env } from "../../../config/env.js";
import { generateToken, sha256 } from "../../../lib/crypto.js";
import { findUserByEmail } from "../../users/users.repository.js";
import { savePasswordReset } from "./passwordReset.repository.js";

const RESET_TTL_MS = 30 * 60 * 1000; // 30 minutes

export async function requestReset(email: string) {
  const user = await findUserByEmail(email);
  if (!user) return;

  const token = generateToken();
  await savePasswordReset(user.id, sha256(token), new Date(Date.now() + RESET_TTL_MS));

  // No email is sent, so read the link here.
  console.log(`Password reset link for ${email}: ${env.WEB_ORIGIN}/reset-password?token=${token}`);
}
