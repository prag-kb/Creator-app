import { prisma } from "../../../db/prisma.js";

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
  latest: (phone) => prisma.otpCode.findFirst({ where: { phone }, orderBy: { createdAt: "desc" } }),
  countSince: (phone, since) => prisma.otpCode.count({ where: { phone, createdAt: { gte: since } } }),
  async create(input) {
    await prisma.otpCode.create({ data: input });
  },
  async incrementAttempts(id) {
    await prisma.otpCode.update({ where: { id }, data: { attempts: { increment: 1 } } });
  },
  async consume(id, at) {
    await prisma.otpCode.update({ where: { id }, data: { consumedAt: at } });
  },
};
