import { z } from "zod";

/*
 * Zod schemas for the onboarding forms. Moves to packages/shared in the API phase.
 */

export const NAME_MAX_LENGTH = 50;
export const USERNAME_MAX_LENGTH = 30;

/** Username characters: lowercase letters, digits, "." and "_" (matches Figma's suggestions: aanya.kapoor, aanya_k). */
export const USERNAME_ALLOWED = /[^a-z0-9._]/g;

export const AVATAR_TYPES = ["image/png", "image/jpeg"];
export const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

/** Copy taken from Figma's 3f states. */
export const PROFILE_MESSAGES = {
  photoRequired: "A profile photo is required", // No profile picture uploaded warning
  photoTooLarge: "This file is too large. Please use a PNG or JPG under 5MB.", // Image size too large error
  photoWrongType: "Please use a PNG or JPG under 5MB.", // not in Figma: the picker already filters to PNG/JPG
  usernameTaken: "This username is already taken.", // Error (Username Taken)
  uploadFailedTitle: "Upload failed", // Crop Photo (Upload Failed)
  uploadFailedBody: "Check your connection and try again.",
} as const;

/** 3f photo: PNG / JPG up to 5MB. */
export const avatarField = z
  .instanceof(File, { error: PROFILE_MESSAGES.photoRequired })
  .refine((file) => AVATAR_TYPES.includes(file.type), { error: PROFILE_MESSAGES.photoWrongType })
  .refine((file) => file.size <= AVATAR_MAX_BYTES, { error: PROFILE_MESSAGES.photoTooLarge });

/** 3f — Complete your profile. "Continue" enables once this passes AND the username is confirmed free. */
export const profileFormSchema = z.object({
  avatar: avatarField,
  firstName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  lastName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  username: z
    .string()
    .trim()
    .regex(new RegExp(`^[a-z0-9._]{3,${USERNAME_MAX_LENGTH}}$`)),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
