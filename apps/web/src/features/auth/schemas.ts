import { z } from "zod";

/*
 * Validation shared by the auth steps. Moves to packages/shared when the API is built,
 * so the server checks exactly the same rules.
 */

/** Copy from Figma 3a error state. */
export const EMAIL_ERROR = "Please enter a valid email address.";

export const emailSchema = z.email({ error: EMAIL_ERROR });

/** Copy from Figma 3c (hint under the password field). */
export const PASSWORD_HINT = "Use 8+ characters with a mix of letters, numbers & symbols.";

export const newPasswordSchema = z
  .string()
  .min(8, { error: PASSWORD_HINT })
  .regex(/[A-Za-z]/, { error: PASSWORD_HINT })
  .regex(/[0-9]/, { error: PASSWORD_HINT })
  .regex(/[^A-Za-z0-9]/, { error: PASSWORD_HINT });
