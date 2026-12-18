import { prisma } from "../../db/prisma.js";
import { Prisma } from "../../generated/prisma/client.js";
import type { User } from "../../generated/prisma/client.js";
import { AppError } from "../../lib/AppError.js";

export type UserRecord = User;

export type UsersRepository = {
  findById(id: string): Promise<UserRecord | null>;
  findByEmail(email: string): Promise<UserRecord | null>;
  findByPhone(phone: string): Promise<UserRecord | null>;
  createWithEmail(input: { email: string; passwordHash: string }): Promise<UserRecord>;
  createWithPhone(phone: string): Promise<UserRecord>;
};

export const usersRepository: UsersRepository = {
  findById: (id) => prisma.user.findUnique({ where: { id } }),
  findByEmail: (email) => prisma.user.findUnique({ where: { email } }),
  findByPhone: (phone) => prisma.user.findUnique({ where: { phone } }),
  async createWithEmail({ email, passwordHash }) {
    try {
      return await prisma.user.create({ data: { email, passwordHash } });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError(409, "EMAIL_TAKEN");
      }
      throw error;
    }
  },
  createWithPhone: (phone) => prisma.user.create({ data: { phone } }),
};
