import { readFile } from "node:fs/promises";
import { prisma } from "../src/db/prisma.js";
import { hashPassword } from "../src/lib/crypto.js";

const EMAIL = "aanya@example.com";
const PASSWORD = "Creator@123";

async function main() {
  const bytes = await readFile(new URL("../../web/public/site_avatar.jpg", import.meta.url));
  const passwordHash = await hashPassword(PASSWORD);
  const profile = {
    firstName: "Aanya",
    lastName: "Kapoor",
    username: "aanya",
    profileCompletedAt: new Date(),
  };

  const user = await prisma.user.upsert({
    where: { email: EMAIL },
    update: { passwordHash, ...profile },
    create: { email: EMAIL, passwordHash, ...profile },
  });

  await prisma.avatar.upsert({
    where: { userId: user.id },
    update: { mime: "image/jpeg", bytes, size: bytes.length },
    create: { userId: user.id, mime: "image/jpeg", bytes, size: bytes.length },
  });

  console.log(`Seeded ${EMAIL}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
