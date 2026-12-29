import request from "supertest";
import { createApp } from "../../src/app.js";
import { aiLimiter, authLimiter, otpVerifyLimiter } from "../../src/middleware/rateLimits.js";

export const app = createApp();

export function newAgent() {
  return request.agent(process.env.API_TEST_URL ?? app);
}

const LOOPBACK_KEYS = ["127.0.0.1", "::ffff:127.0.0.1", "::1", "::/56"];

export function resetLimiters(): void {
  for (const key of LOOPBACK_KEYS) {
    aiLimiter.resetKey(key);
    authLimiter.resetKey(key);
    otpVerifyLimiter.resetKey(key);
  }
}

export function pngBytes(totalSize = 0): Buffer {
  const header = Buffer.from(
    "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000049454e44ae426082",
    "hex",
  );
  return totalSize > header.length ? Buffer.concat([header, Buffer.alloc(totalSize - header.length)]) : header;
}

export const SEED = { email: "aanya@example.com", password: "Creator@123" };

export async function register(agent: ReturnType<typeof newAgent>, email = "aanya@example.com") {
  return agent.post("/api/auth/register").send({ email, password: "Creator@123" });
}
