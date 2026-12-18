import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1),
  OTP_SECRET: z.string().min(32),
  WEB_ORIGIN: z.url(),
  OTP_DEMO_CODE: z
    .string()
    .regex(/^\d{6}$/)
    .optional(),
  /** When set, OTP_DEMO_CODE works only for this number ("+919876543210"); other numbers get random codes. */
  OTP_DEMO_PHONE: z
    .string()
    .regex(/^\+91[6-9]\d{9}$/)
    .optional(),
});

type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`);
    console.error(`Invalid or missing environment variables:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  return parsed.data;
}

export const env: Env = loadEnv();
