import { readFile } from "node:fs/promises";
import { pool, query, withTransaction } from "../src/db/pool.js";
import { hashPassword } from "../src/lib/crypto.js";

const EMAIL = "ananya@example.com";
const PASSWORD = "Creator@123";
const PHONE = "+919876543210";

async function main(): Promise<void> {
  const bytes = await readFile(new URL("../../web/public/site_avatar.jpg", import.meta.url));
  const passwordHash = await hashPassword(PASSWORD);

  await withTransaction(async (client) => {
    const [user] = await query<{ id: string }>(
      `INSERT INTO users (email, phone, password_hash, first_name, last_name, username, profile_completed_at)
       VALUES ($1, $2, $3, 'Ananya', 'Kapoor', 'ananya', now())
       ON CONFLICT (email) DO UPDATE
         SET phone = EXCLUDED.phone,
             password_hash = EXCLUDED.password_hash,
             first_name = EXCLUDED.first_name,
             last_name = EXCLUDED.last_name,
             username = EXCLUDED.username,
             profile_completed_at = EXCLUDED.profile_completed_at
       RETURNING id`,
      [EMAIL, PHONE, passwordHash],
      client,
    );
    await query(
      `INSERT INTO avatars (user_id, mime, bytes, size)
       VALUES ($1, 'image/jpeg', $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET mime = EXCLUDED.mime, bytes = EXCLUDED.bytes, size = EXCLUDED.size`,
      [user!.id, bytes, bytes.length],
      client,
    );
  });

  console.log(`Seeded ${EMAIL}`);
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
