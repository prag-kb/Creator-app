import { z } from "zod";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, PROFILE_MESSAGES, profileFieldsSchema } from "@purplemerit/shared";

export {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  NAME_MAX_LENGTH,
  PROFILE_MESSAGES,
  USERNAME_ALLOWED,
  USERNAME_MAX_LENGTH,
  profileFieldsSchema,
} from "@purplemerit/shared";

export const avatarField = z
  .instanceof(File, { error: PROFILE_MESSAGES.photoRequired })
  .refine((file) => AVATAR_TYPES.includes(file.type), { error: PROFILE_MESSAGES.photoWrongType })
  .refine((file) => file.size <= AVATAR_MAX_BYTES, { error: PROFILE_MESSAGES.photoTooLarge });

export const profileFormSchema = profileFieldsSchema.extend({ avatar: avatarField });
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
