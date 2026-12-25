import { isUniqueViolation, query } from "../../db/pool.js";
import { AppError } from "../../lib/AppError.js";

type User = {
  id: string;
  email: string | null;
  phone: string | null;
  passwordHash: string | null;
};

const USER_COLUMNS = `id, email, phone, password_hash AS "passwordHash"`;

export async function findUserByEmail(email: string) {
  const [user] = await query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE email = $1`, [email]);
  return user ?? null;
}

export async function findUserByPhone(phone: string) {
  const [user] = await query<User>(`SELECT ${USER_COLUMNS} FROM users WHERE phone = $1`, [phone]);
  return user ?? null;
}

export async function createUserWithEmail(email: string, passwordHash: string) {
  try {
    const [user] = await query<User>(
      `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING ${USER_COLUMNS}`,
      [email, passwordHash],
    );
    return user!;
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(409, "EMAIL_TAKEN");
    throw error;
  }
}

// If two requests create the same phone at once, both get the same user.
export async function createUserWithPhone(phone: string) {
  const [user] = await query<User>(
    `INSERT INTO users (phone) VALUES ($1)
     ON CONFLICT (phone) DO UPDATE SET phone = EXCLUDED.phone
     RETURNING ${USER_COLUMNS}`,
    [phone],
  );
  return user!;
}

// What the browser may see. The password hash stays out.
export function toPublicUser(user: User) {
  return { id: user.id, email: user.email, phone: user.phone };
}
