import { query } from "../../../db/pool.js";

export type OtpRecord = {
  id: string;
  phone: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
};

export type OtpRepository = {
  latest(phone: string): Promise<OtpRecord | null>;
  countSince(phone: string, since: Date): Promise<number>;
  create(input: { phone: string; codeHash: string; expiresAt: Date }): Promise<void>;
  incrementAttempts(id: string): Promise<void>;
  consume(id: string, at: Date): Promise<void>;
};

export const otpRepository: OtpRepository = {
  async latest(phone) {
    const [code] = await query<OtpRecord>(
      `SELECT id, phone, code_hash AS "codeHash", attempts, expires_at AS "expiresAt",
              consumed_at AS "consumedAt", created_at AS "createdAt"
         FROM otp_codes
        WHERE phone = $1
        ORDER BY created_at DESC
        LIMIT 1`,
      [phone],
    );
    return code ?? null;
  },

  async countSince(phone, since) {
    const [row] = await query<{ count: number }>(
      "SELECT count(*)::int AS count FROM otp_codes WHERE phone = $1 AND created_at >= $2",
      [phone, since],
    );
    return row!.count;
  },

  async create({ phone, codeHash, expiresAt }) {
    await query("INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1, $2, $3)", [phone, codeHash, expiresAt]);
  },

  async incrementAttempts(id) {
    await query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1", [id]);
  },

  async consume(id, at) {
    await query("UPDATE otp_codes SET consumed_at = $2 WHERE id = $1", [id, at]);
  },
};
