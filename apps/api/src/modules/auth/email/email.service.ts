import { AUTH_MESSAGES } from "@purplemerit/shared";
import { AppError } from "../../../lib/AppError.js";
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from "../../../lib/crypto.js";
import { createUserWithEmail, findUserByEmail, toPublicUser } from "../../users/users.repository.js";
import { startSession } from "../session/session.service.js";

function cleanEmail(email: string) {
  return email.trim().toLowerCase();
}

export async function lookup(rawEmail: string) {
  const email = cleanEmail(rawEmail);
  const user = await findUserByEmail(email);
  return { email, exists: user !== null };
}

export async function register(rawEmail: string, password: string) {
  const passwordHash = await hashPassword(password);
  const user = await createUserWithEmail(cleanEmail(rawEmail), passwordHash);
  const session = await startSession(user.id);
  return { user: toPublicUser(user), session };
}

export async function login(rawEmail: string, password: string) {
  const user = await findUserByEmail(cleanEmail(rawEmail));
  const isCorrect = await verifyPassword(user?.passwordHash ?? DUMMY_PASSWORD_HASH, password);

  if (!user?.passwordHash || !isCorrect) {
    throw new AppError(401, "INCORRECT_PASSWORD", AUTH_MESSAGES.incorrectPassword);
  }

  const session = await startSession(user.id);
  return { user: toPublicUser(user), session };
}
