"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PmButton, PmToggleButton, PmToggleButtonGroup } from "@/components/ui";
import { CreditCard, ImagePlaceholder, LinkSimple } from "@/components/icons";
import { BrowserFrame } from "@/components/shared/BrowserFrame";
import { CreatorSite } from "@/features/creator-site";
import {
  DEFAULT_SITE_THEME,
  SITE_COLORS,
  SITE_FONTS,
  type SiteColorId,
  type SiteFontId,
  type SiteTheme,
} from "@/lib/siteTheme";
import { useFetch } from "@/hooks/useFetch";
import { ROUTES } from "@/lib/routes";
import { saveSiteTheme } from "@/api/onboardingApi";
import { useMe } from "@/hooks/useMe";

/** Username shown when 3f wasn't completed or the profile couldn't be loaded (Figma's example). */
const FALLBACK_USERNAME = "aanya";

const FEATURES = [
  { Icon: ImagePlaceholder, text: "Post exclusive content for your subscribers" },
  { Icon: CreditCard, text: "Sell memberships & one-off unlocks" },
  { Icon: LinkSimple, text: "Replace every other bio link with this one" },
] as const;

const panelClass = "rounded-2xl border border-border-default bg-white";

/** Takes the first key of a single-selection ToggleButtonGroup. */
function firstKey(keys: Set<string | number>) {
  const [key] = keys;
  return key === undefined ? null : String(key);
}

/**
 * 3g — Your Website (Preview + Customize). Full page after onboarding: a scaled, scrollable
 * preview of the creator's site (3f username + avatar), "Make it yours" colour / font pickers
 * that restyle the preview live, and the two exits to the dashboard.
 */
export function WebsiteSetup() {
  const router = useRouter();
  const me = useMe();
  const [theme, setTheme] = useState<SiteTheme>(DEFAULT_SITE_THEME);
  const save = useFetch(saveSiteTheme);
  const [isLeaving, startLeaving] = useTransition();
  const [leavingVia, setLeavingVia] = useState<"complete" | "skip" | null>(null);

  const username = me?.profile?.username || FALLBACK_USERNAME;

  function goToDashboard(via: "complete" | "skip") {
    setLeavingVia(via);
    startLeaving(() => router.push(ROUTES.dashboard));
  }

  async function handleComplete() {
    const result = await save.execute(theme);
    if (result.ok) goToDashboard("complete");
  }

  const isBusy = save.loading || isLeaving;

  return (
    <main className="min-h-dvh bg-white px-4 pt-6 pb-12 sm:px-12">
      <header className="text-center">
        <h1 className="text-[28px] leading-9 font-semibold text-text-primary">Here&apos;s your website</h1>
        <p className="mt-1 text-sm leading-5 text-text-secondary">
          Preview and customize the look — you can always change this later.
        </p>
      </header>

      {/*
        Figma at 1440: preview 800 × 763, panel column 512 wide, 23px apart. Columns keep that
        800 : 512 ratio so they land on Figma's sizes at 1440 and shrink with the screen (stacked below lg).
      */}
      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,800fr)_minmax(0,512fr)]">
        <BrowserFrame
          url={`creators.app/${username}`}
          className="h-[480px] min-w-0 shadow-elevation-md sm:h-[620px] lg:h-[763px]"
        >
          {/* A picture of the site: visible and scrollable, not clickable or focusable. */}
          <div inert>
            <CreatorSite theme={theme} avatarSrc={me?.profile?.avatarUrl} />
          </div>
        </BrowserFrame>

        {/* Figma: panel 512 × 574 starting 4px below the preview's top, feature card 512 × 172 under it. */}
        <div className="grid min-w-0 content-start gap-3 lg:pt-1">
          <section className={`p-6 sm:p-7 lg:h-[574px] ${panelClass}`}>
            <h2 className="text-lg leading-7 font-semibold text-text-primary">Make it yours</h2>
            <p className="mt-3 text-[13px] leading-5 text-text-secondary">
              Pick a look for your site. You can change this anytime.
            </p>

            <h3 className="mt-6 text-[13px] font-medium text-text-primary">Color</h3>
            <PmToggleButtonGroup
              aria-label="Site colour"
              selectionMode="single"
              disallowEmptySelection
              isDetached
              selectedKeys={new Set([theme.colorId])}
              onSelectionChange={(keys) => {
                const id = firstKey(keys);
                if (id) setTheme((current) => ({ ...current, colorId: id as SiteColorId }));
              }}
              className="mt-3 flex flex-wrap justify-start gap-3"
            >
              {SITE_COLORS.map((color) => (
                <PmToggleButton
                  key={color.id}
                  id={color.id}
                  className="group h-auto w-[52px] flex-col gap-2 rounded-none p-0 font-normal [--toggle-button-bg-hover:transparent] [--toggle-button-bg-selected-hover:transparent] [--toggle-button-bg-selected:transparent] [--toggle-button-bg:transparent] md:h-auto"
                >
                  <span
                    className="size-10 rounded-full ring-text-primary ring-offset-2 group-data-[selected=true]:ring-2"
                    style={{ backgroundColor: color.value }}
                  />
                  <span className="text-[11px] text-text-secondary">{color.label}</span>
                </PmToggleButton>
              ))}
            </PmToggleButtonGroup>

            <h3 className="mt-6 text-[13px] font-medium text-text-primary">Font</h3>
            <PmToggleButtonGroup
              aria-label="Site font"
              selectionMode="single"
              disallowEmptySelection
              isDetached
              orientation="vertical"
              selectedKeys={new Set([theme.fontId])}
              onSelectionChange={(keys) => {
                const id = firstKey(keys);
                if (id) setTheme((current) => ({ ...current, fontId: id as SiteFontId }));
              }}
              className="mt-3 flex w-full flex-col gap-3"
            >
              {SITE_FONTS.map((font) => (
                <PmToggleButton
                  key={font.id}
                  id={font.id}
                  style={{ fontFamily: font.fontFamily }}
                  className="h-11 w-full justify-start gap-4 rounded-lg border border-border-default px-4 text-sm font-normal [--toggle-button-bg-hover:var(--color-border-default)] [--toggle-button-bg-selected-hover:var(--color-surface-chip)] [--toggle-button-bg-selected:var(--color-surface-chip)] [--toggle-button-bg:var(--color-surface-chip)] [--toggle-button-fg-selected:var(--color-text-primary)] [--toggle-button-fg:var(--color-text-primary)] data-[selected=true]:border-text-primary md:h-11"
                >
                  <span className="text-base">Aa</span>
                  {font.label}
                </PmToggleButton>
              ))}
            </PmToggleButtonGroup>
          </section>

          <section className={`flex items-center p-6 sm:px-8 lg:h-[172px] ${panelClass}`}>
            <ul className="flex flex-col gap-6">
              {FEATURES.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-sm leading-5 text-text-secondary">
                  <Icon className="size-[18px] shrink-0" />
                  {text}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      {/* Mobile-first: buttons are full width by default, natural width from sm (640px) up. */}
      <div className="mt-10 flex flex-col gap-3 sm:flex-row">
        <PmButton
          isDisabled={isBusy && leavingVia !== "complete"}
          isPending={save.loading || leavingVia === "complete"}
          onPress={handleComplete}
          className="h-16 w-full rounded-lg px-9 text-sm sm:w-auto font-medium [--button-bg-hover:var(--color-action-primary-hover)] [--button-bg:var(--color-action-primary)] [--button-fg:var(--color-text-inverse)] md:h-16"
        >
          Complete Building the Website
        </PmButton>
        <PmButton
          isDisabled={isBusy && leavingVia !== "skip"}
          isPending={leavingVia === "skip"}
          onPress={() => goToDashboard("skip")}
          className="h-16 w-full rounded-lg border sm:w-auto border-border-default px-12 text-sm font-medium [--button-bg-hover:var(--color-surface-chip)] [--button-bg:white] [--button-fg:var(--color-text-primary)] md:h-16"
        >
          Skip to Dashboard
        </PmButton>
      </div>
    </main>
  );
}
