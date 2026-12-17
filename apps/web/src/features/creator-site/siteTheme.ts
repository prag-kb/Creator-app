import { DM_Sans, Figtree, Urbanist } from "next/font/google";

/*
 * The looks a creator can pick for their site (3g "Make it yours").
 * Fonts load only where this module is imported, not on every page.
 */

const figtree = Figtree({ subsets: ["latin"], display: "swap" });
const dmSans = DM_Sans({ subsets: ["latin"], display: "swap" });
const urbanist = Urbanist({ subsets: ["latin"], display: "swap" });

/** Swatch colours (estimated from the Figma screenshot). The first one is the default. */
export const SITE_COLORS = [
  { id: "purple", label: "Purple", value: "#5b3df5" },
  { id: "charcoal", label: "Charcoal", value: "#111111" },
  { id: "orange", label: "Orange", value: "#f25c05" },
  { id: "red", label: "Red", value: "#ef3b2d" },
] as const;

/** Font choices. Geist is the app font (already loaded in the root layout). */
export const SITE_FONTS = [
  { id: "geist", label: "Geist", fontFamily: "var(--font-geist), ui-sans-serif, system-ui, sans-serif" },
  { id: "figtree", label: "Figtree", fontFamily: figtree.style.fontFamily },
  { id: "dm-sans", label: "DM Sans", fontFamily: dmSans.style.fontFamily },
  { id: "urbanist", label: "Urbanist", fontFamily: urbanist.style.fontFamily },
] as const;

export type SiteColorId = (typeof SITE_COLORS)[number]["id"];
export type SiteFontId = (typeof SITE_FONTS)[number]["id"];

export type SiteTheme = { colorId: SiteColorId; fontId: SiteFontId };

export const DEFAULT_SITE_THEME: SiteTheme = { colorId: "purple", fontId: "geist" };

export function siteColor(id: SiteColorId) {
  return SITE_COLORS.find((color) => color.id === id) ?? SITE_COLORS[0];
}

export function siteFont(id: SiteFontId) {
  return SITE_FONTS.find((font) => font.id === id) ?? SITE_FONTS[0];
}
