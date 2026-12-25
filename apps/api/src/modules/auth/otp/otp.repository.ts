import { query } from "../../../db/pool.js";

type OtpCode = {
  id: string;
  codeHash: string;
  attempts: number;
  expiresAt: Date;
  consumedAt: Date | null;
  createdAt: Date;
};

export async function findLatestCode(phone: string) {
  const [code] = await query<OtpCode>(
    `SELECT id, code_hash AS "codeHash", attempts, expires_at AS "expiresAt",
            consumed_at AS "consumedAt", created_at AS "createdAt"
       FROM otp_codes
      WHERE phone = $1
      ORDER BY created_at DESC
      LIMIT 1`,
    [phone],
  );
  return code ?? null;
}

export async function countCodesSince(phone: string, since: Date) {
  const rows = await query("SELECT id FROM otp_codes WHERE phone = $1 AND created_at >= $2", [phone, since]);
  return rows.length;
}

export async function saveCode(phone: string, codeHash: string, expiresAt: Date) {
  await query("INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES ($1, $2, $3)", [phone, codeHash, expiresAt]);
}

export async function addWrongAttempt(id: string) {
  await query("UPDATE otp_codes SET attempts = attempts + 1 WHERE id = $1", [id]);
}

export async function markCodeUsed(id: string) {
  await query("UPDATE otp_codes SET consumed_at = now() WHERE id = $1", [id]);
}
