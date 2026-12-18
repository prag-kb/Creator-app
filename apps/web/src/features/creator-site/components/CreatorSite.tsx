import type { CSSProperties } from "react";
import { PmButton } from "@/components/ui";
import { NavIcon } from "@/components/icons";
import { DEMO_SITE } from "@/constants/demoContent";
import { siteColor, siteFont, type SiteTheme } from "@/lib/siteTheme";
import { FeedColumn } from "./FeedColumn";
import { ProfileColumn } from "./ProfileColumn";
import { SideColumn } from "./SideColumn";
import { accentButtonClass } from "@/styles/site";

export type CreatorSiteProps = {
  theme: SiteTheme;
  /** The creator's photo (3f crop). Falls back to Figma's demo avatar. */
  avatarSrc?: string | null;
};

/**
 * A creator's public site, laid out at 1280px desktop width (3g previews it scaled down in a
 * BrowserFrame). The chosen colour is the --site-accent CSS variable; the chosen font is set
 * on the root and inherited by everything inside.
 */
export function CreatorSite({ theme, avatarSrc }: CreatorSiteProps) {
  const style = {
    "--site-accent": siteColor(theme.colorId).value,
    "--site-accent-hover": siteColor(theme.colorId).hover,
    fontFamily: siteFont(theme.fontId).fontFamily,
  } as CSSProperties;

  return (
    <div style={style} className="min-h-[1100px] bg-white pb-16 text-text-primary">
      <header className="flex h-16 items-center justify-between border-b border-border-default px-8">
        <nav className="flex h-full items-center gap-6 text-sm">
          <span className="flex h-full items-center border-b-2 border-text-primary font-semibold">Home</span>
          <span className="text-text-secondary">Exclusive</span>
        </nav>
        <div className="flex items-center gap-4">
          <span className="text-sm font-medium">Log In</span>
          <PmButton className={`h-10 rounded-lg px-5 text-sm font-semibold ${accentButtonClass}`}>Join</PmButton>
          <NavIcon className="size-10" />
        </div>
      </header>

      <main className="mx-auto mt-10 grid max-w-[1120px] grid-cols-[336px_1fr_264px] items-start gap-4">
        <ProfileColumn avatarSrc={avatarSrc || DEMO_SITE.avatarSrc} />
        <FeedColumn />
        <SideColumn />
      </main>
    </div>
  );
}
