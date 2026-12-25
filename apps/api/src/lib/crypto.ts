import crypto from "node:crypto";
import argon2 from "argon2";

export function generateToken() {
  return crypto.randomBytes(32).toString("base64url");
}

export function generateOtpCode() {
  return crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function sha256(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hmacSha256(secret: string, value: string) {
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

export function hashPassword(password: string) {
  return argon2.hash(password, { type: argon2.argon2id });
}

export async function verifyPassword(hash: string, password: string) {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}

// Compared when an email has no account, so a wrong email takes as long as a wrong password.
export const DUMMY_PASSWORD_HASH = await hashPassword(generateToken());
