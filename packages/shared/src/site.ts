import { z } from "zod";

export const siteThemeSchema = z.object({
  colorId: z.enum(["purple", "charcoal", "orange", "red"]),
  fontId: z.enum(["geist", "figtree", "dm-sans", "urbanist"]),
});
export type SiteTheme = z.infer<typeof siteThemeSchema>;
export type SiteColorId = SiteTheme["colorId"];
export type SiteFontId = SiteTheme["fontId"];
