import { AppError } from "../../lib/AppError.js";
import { isUniqueViolation, query } from "../../db/pool.js";

export type UserRecord = {
  id: string;
  email: string | null;
  phone: string | null;
  passwordHash: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  profileCompletedAt: Date | null;
  siteCompletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type UsersRepository = {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findByPhone(phone: string): Promise<UserRecord | null>;
  createWithEmail(input: { email: string; passwordHash: string }): Promise<UserRecord>;
  createWithPhone(phone: string): Promise<UserRecord>;
};

/** Every column of UserRecord, snake_case → camelCase. */
const USER_COLUMNS = `
  id, email, phone,
  password_hash AS "passwordHash",
  first_name AS "firstName",
  last_name AS "lastName",
  username,
  profile_completed_at AS "profileCompletedAt",
  site_completed_at AS "siteCompletedAt",
  created_at AS "createdAt",
  updated_at AS "updatedAt"`;

async function findOne(where: string, value: string): Promise<UserRecord | null> {
  const [user] = await query<UserRecord>(`SELECT ${USER_COLUMNS} FROM users WHERE ${where} = $1`, [value]);
  return user ?? null;
}

export const usersRepository: UsersRepository = {
  findById: (id) => findOne("id", id),
  findByEmail: (email) => findOne("email", email),
  findByPhone: (phone) => findOne("phone", phone),

  async createWithEmail({ email, passwordHash }) {
    try {
      const [user] = await query<UserRecord>(
        `INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING ${USER_COLUMNS}`,
        [email, passwordHash],
      );
      return user!;
    } catch (error) {
      if (isUniqueViolation(error)) throw new AppError(409, "EMAIL_TAKEN");
      throw error;
    }
  },

  async createWithPhone(phone) {
    const [user] = await query<UserRecord>(`INSERT INTO users (phone) VALUES ($1) RETURNING ${USER_COLUMNS}`, [phone]);
    return user!;
  },
};
