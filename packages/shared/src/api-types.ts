import { z } from "zod";
import {
  createAccountFormSchema,
  emailFormSchema,
  loginFormSchema,
  otpFormSchema,
  phoneFormSchema,
  resetRequestFormSchema,
} from "./auth.schema";
import { profileFieldsSchema } from "./profile.schema";
import type { SiteTheme } from "./site";

export type PublicUser = { id: string; email: string | null; phone: string | null };

export type ProfileSummary = {
  firstName: string;
  lastName: string;
  username: string;
  avatarUrl: string | null;
};

export type MeResponse = {
  user: PublicUser;
  profile: ProfileSummary | null;
  site: SiteTheme | null;
};

export type UsernameCheck = { username: string; available: boolean; suggestions: string[] };

export const lookupBodySchema = emailFormSchema;
export const registerBodySchema = createAccountFormSchema;
export const loginBodySchema = loginFormSchema;
export const forgotBodySchema = resetRequestFormSchema;
export const otpSendBodySchema = phoneFormSchema;
export const otpVerifyBodySchema = phoneFormSchema.extend(otpFormSchema.shape);
export const usernameCheckQuerySchema = z.object({
  u: z.string(),
  first: z.string().default(""),
  last: z.string().default(""),
});
export const profileBodySchema = profileFieldsSchema;
/** `:userId` in /api/avatars/:userId (ids are UUIDs). */
export const userIdParamsSchema = z.object({ userId: z.uuid() });
