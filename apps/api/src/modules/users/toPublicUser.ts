import type { PublicUser } from "@purplemerit/shared";
import type { UserRecord } from "./users.repository.js";

export function toPublicUser(user: UserRecord): PublicUser {
  return { id: user.id, email: user.email, phone: user.phone };
}
