import { z } from "zod";

/*
 * Zod schemas for the onboarding forms. The client-only avatar File field lives in the web app.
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

/** 3f text fields: names and username (everything except the photo). */
export const profileFieldsSchema = z.object({
  firstName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  lastName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  username: z
    .string()
    .trim()
    .regex(new RegExp(`^[a-z0-9._]{3,${USERNAME_MAX_LENGTH}}$`)),
});
export type ProfileFields = z.infer<typeof profileFieldsSchema>;
