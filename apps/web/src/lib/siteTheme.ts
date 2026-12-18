import { DM_Sans, Figtree, Urbanist } from "next/font/google";
import type { SiteColorId, SiteFontId, SiteTheme } from "@purplemerit/shared";

export type { SiteColorId, SiteFontId, SiteTheme };

/*
 * The looks a creator can pick for their site (3g "Make it yours").
 * Fonts load only where this module is imported, not on every page.
 */

const figtree = Figtree({ subsets: ["latin"], display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap" });
const urbanist = Urbanist({ subsets: ["latin"], display: "swap" });

/**
 * Swatch colours: Figma's "Accent Color" variable modes (Accent/Primary + Accent/PrimaryHover).
 * The first one is the default.
 */
export const SITE_COLORS = [
  { id: "purple", label: "Purple", value: "#592eff", hover: "#3f1fd1" }, // purple/600, purple/700
  { id: "charcoal", label: "Charcoal", value: "#2b2b2b", hover: "#4a4a4a" }, // accent/charcoal(-hover)
  { id: "orange", label: "Orange", value: "#ff4d00", hover: "#c23a00" }, // accent/flare-orange(-hover)
  { id: "red", label: "Red", value: "#e9281f", hover: "#b91a12" }, // accent/signal-red(-hover)
] as const satisfies readonly { id: SiteColorId; [key: string]: unknown }[];

/** Font choices. Geist is the app font (already loaded in the root layout). */
export const SITE_FONTS = [
  { id: "geist", label: "Geist", fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif" },
  { id: "figtree", label: "Figtree", fontFamily: figtree.style.fontFamily },
  { id: "dm-sans", label: "DM Sans", fontFamily: dmSans.style.fontFamily },
  { id: "urbanist", label: "Urbanist", fontFamily: urbanist.style.fontFamily },
] as const satisfies readonly { id: SiteFontId; [key: string]: unknown }[];

export const DEFAULT_SITE_THEME: SiteTheme = { colorId: "purple", fontId: "geist" };

export function siteColor(id: SiteColorId) {
  return SITE_COLORS.find((color) => color.id === id) ?? SITE_COLORS[0];
}

export function siteFont(id: SiteFontId) {
  return SITE_FONTS.find((font) => font.id === id) ?? SITE_FONTS[0];
}
