import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  OTP_SECRET: z.string().min(32),
  WEB_ORIGIN: z.url(),
  OTP_DEMO_CODE: z.string().regex(/^\d{6}$/).optional(),
  OTP_DEMO_PHONE: z.string().regex(/^\+91[6-9]\d{9}$/).optional(),
});

const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("Invalid or missing environment variables:");
  for (const issue of result.error.issues) {
    console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = result.data;
