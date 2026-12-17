import { z } from "zod";

/*
 * Zod schemas for the onboarding forms. Moves to packages/shared in the API phase.
 */

export const NAME_MAX_LENGTH = 50;
export const USERNAME_MAX_LENGTH = 30;

/** Username characters: lowercase letters, digits, "." and "_" (matches Figma's suggestions: aanya.kapoor, aanya_k). */
export const USERNAME_ALLOWED = /[^a-z0-9._]/g;

/** 3f — Complete your profile. "Continue" enables once this passes. */
export const profileFormSchema = z.object({
  firstName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  lastName: z.string().trim().min(1).max(NAME_MAX_LENGTH),
  username: z
    .string()
    .trim()
    .regex(new RegExp(`^[a-z0-9._]{3,${USERNAME_MAX_LENGTH}}$`)),
});
export type ProfileFormValues = z.infer<typeof profileFormSchema>;
