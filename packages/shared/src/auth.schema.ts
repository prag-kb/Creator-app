import { z } from "zod";

/*
 * Zod schemas for every auth form. One schema per form; the web steps and the API validate with these.
 */

/** Copy taken from Figma. */
export const AUTH_MESSAGES = {
  invalidEmail: "Please enter a valid email address.", // 3a error state
  passwordHint: "Use 8+ characters with a mix of letters, numbers & symbols.", // 3c hint (grey)
  passwordRules: "Password must be 8+ characters and include a letter, a number, and a symbol.", // 3c error state
  passwordRequired: "Enter your password.",
  incorrectPassword: "Incorrect password. Try again or reset it.", // 3b error state (copy from the Figma file)
  otpMismatch: "That code didn't match. Try again.", // 3e error state (copy from the Figma file)
};

const emailField = z.email({ error: AUTH_MESSAGES.invalidEmail });

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 16;

/** 3c password rules: 8 to 16 characters with a letter, a number and a symbol. */
function isStrongPassword(value: string) {
  const hasLetter = /[A-Za-z]/.test(value);
  const hasNumber = /[0-9]/.test(value);
  const hasSymbol = /[^A-Za-z0-9]/.test(value);
  const hasRightLength = value.length >= PASSWORD_MIN_LENGTH && value.length <= PASSWORD_MAX_LENGTH;
  return hasLetter && hasNumber && hasSymbol && hasRightLength;
}

/** 3a — Sign in or sign up with email. */
export const emailFormSchema = z.object({
  email: z.string().trim().pipe(emailField),
});

/** 3b — Log in to an existing account. */
export const loginFormSchema = z.object({
  email: emailField,
  password: z.string().min(1, { error: AUTH_MESSAGES.passwordRequired }).max(PASSWORD_MAX_LENGTH),
});

/** 3c — Create a new account. */
export const createAccountFormSchema = z.object({
  email: emailField,
  password: z.string().refine(isStrongPassword, { error: AUTH_MESSAGES.passwordRules }),
});

/** 3b-r1 — Request a password reset link. */
export const resetRequestFormSchema = z.object({
  email: emailField,
});

/** "+91" + 10 digits. The phone field holds at most this many characters. */
export const PHONE_MAX_LENGTH = 13;

/**
 * 3a-phone — Sign in or sign up with a mobile number. Accepts "+919876543210", "919876543210"
 * or "9876543210" and normalises to Figma's display format "+91 98765 43210" (used on 3e).
 */
export const phoneFormSchema = z.object({
  phone: z
    .string()
    .transform((value) => value.replace(/[\s-]/g, ""))
    .pipe(z.string().regex(/^(\+?91)?[6-9]\d{9}$/))
    .transform((digits) => {
      const local = digits.slice(-10);
      return `+91 ${local.slice(0, 5)} ${local.slice(5)}`;
    }),
});

export const OTP_LENGTH = 6;

/** 3e — 6-digit verification code. */
export const otpFormSchema = z.object({
  code: z.string().regex(/^\d{6}$/),
});

/** First error message of a failed parse, for showing under a field. */
export function firstErrorMessage(error: z.ZodError) {
  return error.issues[0]?.message ?? null;
}
