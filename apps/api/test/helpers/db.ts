import { prisma } from "../../src/db/prisma.js";

export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    "TRUNCATE users, sessions, otp_codes, password_resets, avatars, sites CASCADE",
  );
}

export async function closeDb(): Promise<void> {
  await prisma.$disconnect();
}
