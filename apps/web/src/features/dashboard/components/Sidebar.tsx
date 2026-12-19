"use client";

import Image from "next/image";
import { Manrope } from "next/font/google";
import { usePathname } from "next/navigation";
import { PmButton, PmLinkButton, PmSkeleton } from "@/components/ui";
import {
  BookOpen,
  Calendar,
  CaretRight,
  ChartBar,
  ChatCircleDots,
  ChevronDown,
  Handshake,
  House,
  Images,
  Lightning,
  UpDown,
  Wallet,
  type IconComponent,
} from "@/components/icons";
import { useMe } from "@/hooks/useMe";
import { ROUTES } from "@/lib/routes";

/** Figma sets the website pill and account block texts in Manrope; the rest of the app is Geist. */
const manrope = Manrope({ subsets: ["latin"], display: "swap" });

type NavItem = { label: string; Icon: IconComponent; href?: string; badge?: number };

/** Only Bookings has a designed page; every other item is shown but inactive. */
const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Home", Icon: House },
      { label: "Bookings", Icon: Calendar, href: ROUTES.dashboard },
      { label: "Messages", Icon: ChatCircleDots },
      { label: "Analytics", Icon: ChartBar },
    ],
  },
  {
    title: "MAIN",
    items: [
      { label: "Brands & Work", Icon: Handshake, badge: 3 },
      { label: "DM Automation", Icon: Lightning },
      { label: "Scheduling Posts", Icon: Images },
    ],
  },
  {
    title: "MORE",
    items: [
      { label: "Wallet & Earnings", Icon: Wallet },
      { label: "Learn & Earn", Icon: BookOpen },
    ],
  },
];

/** Shared by every nav row: 42 tall (9 / 10 padding), r8, 16px icon, Geist Regular 16/24. */
const navItemClass =
  "h-auto w-full justify-start gap-2.5 rounded-lg px-2.5 py-[9px] text-base leading-6 font-normal text-text-primary md:h-auto " +
  "[--button-fg:var(--color-text-primary)]";

/** Undesigned targets: rendered as normal, but disabled (no hover, no focus, no action). */
const inactiveClass = "disabled:opacity-100";

/** Figma "Avatars": 32px dark circle; the creator's photo when they uploaded one. */
function Avatar({ src, name }: { src: string | null | undefined; name: string }) {
  if (src) {
    return (
      <Image
        src={src}
        alt=""
        width={32}
        height={32}
        unoptimized={src.startsWith("/api/")}
        className="size-8 shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-[#2b2b2b] text-[13px] font-semibold text-white"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** "3" badge on Brands & Work: 18px red circle (Icon/Error). */
function Badge({ count }: { count: number }) {
  return (
    <span className="ml-auto flex size-[18px] items-center justify-center rounded-full bg-icon-error text-xs leading-4 text-text-inverse">
      {count}
    </span>
  );
}

/**
 * Figma "Sidebar" (C1 and every dashboard frame): logo, "YOUR WEBSITE" pill, the OVERVIEW / MAIN / MORE
 * nav groups and the account block pinned to the bottom. 266 wide, #f5f6f9, 24 / 20 padding inside Figma's 1px
 * stroke (so content starts at 21, 25), 20 between blocks.
 * The same component fills the desktop rail and the mobile drawer; `onNavigate` closes the drawer.
 */
export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useMe();
  const isBookings = pathname === ROUTES.dashboard || pathname.startsWith(`${ROUTES.dashboard}/`);

  const profile = me?.profile ?? null;
  const fullName = profile ? `${profile.firstName} ${profile.lastName}`.trim() : "";
  const contact = me?.user.email || me?.user.phone || "";
  const siteUrl = profile?.username ? `creators.app/${profile.username}` : "creators.app";

  return (
    <div className="flex h-full min-h-0 flex-col gap-5 hover:overflow-y-auto bg-[#f5f6f9] pt-[25px] pr-5 pb-[25px] pl-[21px]">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="size-6 shrink-0 rounded-md bg-action-dark" />
        <span className="text-base leading-6 font-semibold text-text-primary">Creators.app</span>
      </div>

      <section aria-labelledby="sidebar-website" className="flex flex-col gap-2">
        <h2 id="sidebar-website" className="pt-1 pb-1.5 text-xs leading-4 font-normal text-text-tertiary">
          YOUR WEBSITE
        </h2>
        {/* Website Link Pill: its dropdown isn't designed, so it is inactive. */}
        <PmButton
          isDisabled
          className={`h-14 w-full justify-start gap-2.5 rounded-xl border border-border-default px-3 text-[13px] leading-none font-medium md:h-14 [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)] ${inactiveClass} ${manrope.className}`}
        >
          {me ? (
            <>
              <Avatar src={profile?.avatarUrl} name={fullName || siteUrl} />
              <span className="min-w-0 flex-1 truncate text-left">{siteUrl}</span>
              {/* Figma Icon/CaretDown, 16×16, 12px from the pill's right edge. */}
              <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
            </>
          ) : (
            <>
              <PmSkeleton className="size-8 shrink-0 rounded-full" />
              <PmSkeleton className="h-3.5 flex-1 rounded-md" />
            </>
          )}
          <CaretRight className="m-0 size-4 shrink-0" />
        </PmButton>
      </section>

      <nav aria-label="Dashboard" className="flex flex-col gap-5">
        {NAV_GROUPS.map((group) => (
          <section key={group.title} aria-labelledby={`sidebar-${group.title}`} className="flex flex-col gap-0.5">
            <h2
              id={`sidebar-${group.title}`}
              className="px-2.5 pt-1 pb-1.5 text-xs leading-4 font-normal text-text-tertiary"
            >
              {group.title}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.items.map(({ label, Icon, href, badge }) => {
                const content = (
                  <>
                    <Icon className="m-0 size-4 shrink-0" />
                    {label}
                    {badge ? <Badge count={badge} /> : null}
                  </>
                );
                return (
                  <li key={label}>
                    {href ? (
                      // Active item: the white bordered card (44 tall: 1px border around the 42 row).
                      <PmLinkButton
                        href={href}
                        variant="ghost"
                        onClick={onNavigate}
                        aria-current={isBookings ? "page" : undefined}
                        className={`${navItemClass} border ${
                          isBookings
                            ? "border-border-default [--button-bg-hover:var(--color-surface-raised)] [--button-bg:var(--color-surface-raised)]"
                            : "border-transparent [--button-bg-hover:var(--color-surface-raised)] [--button-bg:transparent]"
                        }`}
                      >
                        {content}
                      </PmLinkButton>
                    ) : (
                      <PmButton isDisabled className={`${navItemClass} [--button-bg:transparent] ${inactiveClass}`}>
                        {content}
                      </PmButton>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="flex-1" />

      {/* Account Block: 63 tall, r12. Its menu isn't designed, so it is inactive. */}
      <PmButton
        isDisabled
        aria-label={me ? `Account: ${fullName || contact}` : "Account"}
        className={`h-auto w-full shrink-0 justify-start gap-3 rounded-xl border border-border-default px-2.5 py-[9px] md:h-auto [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)] ${inactiveClass} ${manrope.className}`}
      >
        {me ? (
          <>
            <Avatar src={profile?.avatarUrl} name={fullName || contact} />
            <span className="flex min-w-0 flex-1 flex-col text-left">
              {fullName && <span className="truncate text-sm leading-6 font-semibold">{fullName}</span>}
              <span
                className={
                  fullName
                    ? "mt-px truncate text-[11px] leading-4 font-normal text-text-tertiary"
                    : "truncate text-sm leading-6 font-semibold"
                }
              >
                {contact}
              </span>
            </span>
          </>
        ) : (
          <>
            <PmSkeleton className="size-8 shrink-0 rounded-full" />
            <span className="flex flex-1 flex-col gap-2 py-1">
              <PmSkeleton className="h-3.5 w-24 rounded-md" />
              <PmSkeleton className="h-3 w-32 rounded-md" />
            </span>
          </>
        )}
        <UpDown className="m-0 h-[33px] w-4 shrink-0" />
      </PmButton>
    </div>
  );
}
