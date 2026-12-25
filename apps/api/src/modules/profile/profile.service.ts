import { PROFILE_MESSAGES, type ProfileFields } from "@purplemerit/shared";
import { AppError } from "../../lib/AppError.js";
import { avatarUrlFor, detectImageType } from "./avatar.js";
import { findAvatar, findTakenUsernames, saveAvatar, saveProfile } from "./profile.repository.js";

function lettersAndDigits(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

// Says if a username is free. If it isn't, suggests up to three free ones.
export async function checkUsername(userId: string, rawUsername: string, firstName: string, lastName: string) {
  const username = rawUsername.trim().toLowerCase();
  const first = lettersAndDigits(firstName) || username;
  const last = lettersAndDigits(lastName);

  let ideas = [`${first}.creator`, `${first}_1`, `its${first}`];
  if (last) ideas = [`${first}.${last}`, `${first}_${last[0]}`, `its${first}`];

  const taken = await findTakenUsernames([username, ...ideas], userId);
  if (!taken.includes(username)) return { username, available: true, suggestions: [] };

  const suggestions = ideas.filter((idea) => !taken.includes(idea));
  return { username, available: false, suggestions };
}

export async function uploadAvatar(userId: string, photo: Buffer) {
  const mime = detectImageType(photo);
  if (!mime) throw new AppError(415, "AVATAR_WRONG_TYPE", PROFILE_MESSAGES.photoWrongType);

  const updatedAt = await saveAvatar(userId, mime, photo);
  return avatarUrlFor(userId, updatedAt);
}

export async function updateProfile(userId: string, fields: ProfileFields) {
  const avatar = await findAvatar(userId);
  if (!avatar) throw new AppError(400, "AVATAR_REQUIRED", PROFILE_MESSAGES.photoRequired);

  await saveProfile(userId, fields);
}
