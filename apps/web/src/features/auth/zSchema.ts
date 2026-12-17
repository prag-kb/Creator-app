import { z } from "zod";

/*
 * Zod schemas for every auth form. One schema per form; the steps validate with these,
 * and they move to packages/shared in the API phase so the server checks the same rules.
 */

/** Copy taken from Figma. */
export const AUTH_MESSAGES = {
  invalidEmail: "Please enter a valid email address.", // 3a error state
  passwordHint: "Use 8+ characters with a mix of letters, numbers & symbols.", // 3c hint
  passwordRequired: "Enter your password.",
  passwordTooLong: "Use 16 characters or fewer.", // not in Figma
} as const;

const emailField = z.email({ error: AUTH_MESSAGES.invalidEmail });

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 16;

/** 3c password rules. Each rule is checked separately so the UI can tell which ones pass. */
export const PASSWORD_RULES = {
  minLength: (value: string) => value.length >= PASSWORD_MIN_LENGTH,
  maxLength: (value: string) => value.length <= PASSWORD_MAX_LENGTH,
  hasLetter: (value: string) => /[A-Za-z]/.test(value),
  hasNumber: (value: string) => /[0-9]/.test(value),
  hasSymbol: (value: string) => /[^A-Za-z0-9]/.test(value),
} as const;

export const newPasswordField = z
  .string()
  .refine(PASSWORD_RULES.minLength, { error: AUTH_MESSAGES.passwordHint })
  .refine(PASSWORD_RULES.maxLength, { error: AUTH_MESSAGES.passwordTooLong })
  .refine(PASSWORD_RULES.hasLetter, { error: AUTH_MESSAGES.passwordHint })
  .refine(PASSWORD_RULES.hasNumber, { error: AUTH_MESSAGES.passwordHint })
  .refine(PASSWORD_RULES.hasSymbol, { error: AUTH_MESSAGES.passwordHint });

/** 3a — Sign in or sign up with email. */
export const emailFormSchema = z.object({
  email: z.string().trim().pipe(emailField),
});
export type EmailFormValues = z.infer<typeof emailFormSchema>;

/** 3b — Log in to an existing account. */
export const loginFormSchema = z.object({
  email: emailField,
  password: z
    .string()
    .min(1, { error: AUTH_MESSAGES.passwordRequired })
    .max(PASSWORD_MAX_LENGTH, { error: AUTH_MESSAGES.passwordTooLong }),
});
export type LoginFormValues = z.infer<typeof loginFormSchema>;

/** 3c — Create a new account. */
export const createAccountFormSchema = z.object({
  email: emailField,
  password: newPasswordField,
});
export type CreateAccountFormValues = z.infer<typeof createAccountFormSchema>;

/** 3b-r1 — Request a password reset link. */
export const resetRequestFormSchema = z.object({
  email: emailField,
});
export type ResetRequestFormValues = z.infer<typeof resetRequestFormSchema>;

/** First error message of a failed parse, for showing under a field. */
export function firstErrorMessage(error: z.ZodError): string | null {
  return error.issues[0]?.message ?? null;
}
