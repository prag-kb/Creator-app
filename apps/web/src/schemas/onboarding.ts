import { z } from "zod";
import { AVATAR_MAX_BYTES, AVATAR_TYPES, PROFILE_MESSAGES, profileFieldsSchema } from "@purplemerit/shared";

/*
 * Onboarding schemas. The shared rules come from @purplemerit/shared; only the browser-only
 * avatar File field lives here.
 */

export {
  AVATAR_MAX_BYTES,
  AVATAR_TYPES,
  NAME_MAX_LENGTH,
  PROFILE_MESSAGES,
  USERNAME_ALLOWED,
  USERNAME_MAX_LENGTH,
  profileFieldsSchema,
} from "@purplemerit/shared";

/** 3f photo: PNG / JPG up to 5MB. */
export const avatarField = z
  .instanceof(File, { error: PROFILE_MESSAGES.photoRequired })
  .refine((file) => AVATAR_TYPES.includes(file.type), { error: PROFILE_MESSAGES.photoWrongType })
  .refine((file) => file.size <= AVATAR_MAX_BYTES, { error: PROFILE_MESSAGES.photoTooLarge });

/** 3f — Complete your profile. "Continue" enables once this passes AND the username is confirmed free. */
export const profileFormSchema = profileFieldsSchema.extend({ avatar: avatarField });
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
