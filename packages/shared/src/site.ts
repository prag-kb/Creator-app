import { z } from "zod";

export const SITE_COLOR_IDS = ["purple", "charcoal", "orange", "red"] as const;
export const SITE_FONT_IDS = ["geist", "figtree", "dm-sans", "urbanist"] as const;

export type SiteColorId = (typeof SITE_COLOR_IDS)[number];
export type SiteFontId = (typeof SITE_FONT_IDS)[number];

export const siteThemeSchema = z.object({
  colorId: z.enum(SITE_COLOR_IDS),
  fontId: z.enum(SITE_FONT_IDS),
});
export type SiteTheme = z.infer<typeof siteThemeSchema>;
