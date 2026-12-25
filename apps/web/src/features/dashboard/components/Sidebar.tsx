"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AppLogo } from "@/components/shared/AppLogo";
import { Button, LinkButton, Skeleton } from "@/components/ui";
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
import { SITE_DOMAIN } from "@/lib/brand";
import { ROUTES } from "@/lib/routes";
import { SignOutButton } from "./SignOutButton";

type NavItem = {
  label: string;
  Icon: IconComponent;
  href?: string;
  badge?: number;
  isActive: boolean;
  children?: { label: string; href: string }[];
};

const NAV_GROUPS: { title: string; items: NavItem[], hide:boolean }[] = [
  {
    title: "OVERVIEW",
    items: [
      { label: "Home", Icon: House, href: ROUTES.creatorHome, isActive: true },
      {
        label: "Bookings",
        Icon: Calendar,
        href: ROUTES.dashboard,
        isActive: true,
        // These two links show while a Bookings page is open.
        children: [
          { label: "Calls", href: ROUTES.dashboard },
          { label: "Availability & pricing", href: ROUTES.availability },
        ],
      },
      { label: "Messages", Icon: ChatCircleDots,isActive: false },
      { label: "Analytics", Icon: ChartBar, isActive: true },
    ],
    hide: false
  },
  {
    title: "MAIN",
    items: [
      { label: "Brands & Work", Icon: Handshake, badge: 3, isActive: true },
      { label: "DM Automation", Icon: Lightning, isActive: true },
      { label: "Scheduling Posts", Icon: Images, isActive: true },
    ],
    hide: true
  },
  {
    title: "MORE",
    items: [
      { label: "Wallet & Earnings", Icon: Wallet, isActive: true },
      { label: "Learn & Earn", Icon: BookOpen, isActive: true },
    ],
    hide: true
  },
];

const navItemClass =
  "h-auto w-full justify-start gap-2.5 rounded-lg px-2.5 py-[9px] text-base leading-6 font-normal text-text-primary md:h-auto " +
  "[--button-fg:var(--color-text-primary)]";

const inactiveClass = "disabled:opacity-100";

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
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-action-dark text-[13px] font-semibold text-white"
    >
      {name.trim().charAt(0).toUpperCase()}
    </span>
  );
}

function Badge({ count }: { count: number }) {
  return (
    <span className="ml-auto flex size-[18px] items-center justify-center rounded-full bg-icon-error text-xs leading-4 text-text-inverse">
      {count}
    </span>
  );
}

type SubLinkProps = { label: string; href: string; isCurrent: boolean; onClick?: () => void };

function SubLink({ label, href, isCurrent, onClick }: SubLinkProps) {
  return (
    <Link
      href={href}
      onClick={onClick}
      aria-current={isCurrent ? "page" : undefined}
      className={`mt-0.5 flex min-h-10 items-center rounded-lg pl-9 text-[15px] ${
        isCurrent ? "bg-white font-semibold" : "text-text-secondary hover:bg-white"
      }`}
    >
      {label}
    </Link>
  );
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const me = useMe();

  const profile = me?.profile ?? null;
  const fullName = profile ? `${profile.firstName} ${profile.lastName}`.trim() : "";
  const contact = me?.user.email || me?.user.phone || "";
  const siteUrl = profile?.username ? `${SITE_DOMAIN}/${profile.username}` : SITE_DOMAIN;

  return (
    <div className="flex h-full min-h-0 flex-col gap-5 overflow-y-auto bg-coral-light pt-[25px] pr-5 pb-[25px] pl-[21px]">
      <AppLogo />

      <section aria-labelledby="sidebar-website" className="flex flex-col gap-2">
        <h2 id="sidebar-website" className="pt-1 pb-1.5 text-xs leading-4 font-normal text-text-tertiary">
          YOUR WEBSITE
        </h2>
        <Button
          isDisabled
          className={`h-14 w-full justify-start gap-2.5 rounded-xl border border-border-default px-3 text-[13px] leading-none font-medium md:h-14 [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)] ${inactiveClass}`}
        >
          {me ? (
            <>
              <Avatar src={profile?.avatarUrl} name={fullName || siteUrl} />
              <span className="min-w-0 flex-1 truncate text-left">{siteUrl}</span>
              <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
            </>
          ) : (
            <>
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <Skeleton className="h-3.5 flex-1 rounded-md" />
            </>
          )}
          <CaretRight className="m-0 size-4 shrink-0" />
        </Button>
      </section>

      <nav aria-label="Dashboard" className="flex flex-col gap-5">
        {NAV_GROUPS.map((group) => (
          group?.hide ? null :
          <section key={group.title} aria-labelledby={`sidebar-${group.title}`} className="flex flex-col gap-0.5">
            <h2
              id={`sidebar-${group.title}`}
              className="px-2.5 pt-1 pb-1.5 text-xs leading-4 font-normal text-text-tertiary"
            >
              {group.title}
            </h2>
            <ul className="flex flex-col gap-0.5">
              {group.items.map(({ label, Icon, href, badge, isActive, children }) => {
                const isOpen = href !== undefined && (pathname === href || pathname.startsWith(`${href}/`));
                // On a Bookings page, the open link below it is highlighted instead.
                const isCurrent = isOpen && !children;
                const content = (
                  <>
                    <Icon className="m-0 size-4 shrink-0" />
                    {label}
                    {badge ? <Badge count={badge} /> : null}
                  </>
                );
                return (
                  isActive ? 
                  <li key={label}>
                    {href ? (
                      <LinkButton
                        href={href}
                        variant="ghost"
                        onClick={onNavigate}
                        aria-current={isCurrent ? "page" : undefined}
                        className={`${navItemClass} border ${
                          isCurrent
                            ? "border-border-default [--button-bg-hover:var(--color-surface-raised)] [--button-bg:var(--color-surface-raised)]"
                            : "border-transparent [--button-bg-hover:var(--color-surface-raised)] [--button-bg:transparent]"
                        }`}
                      >
                        {content}
                      </LinkButton>
                    ) : (
                      <Button isDisabled className={`${navItemClass} [--button-bg:transparent] ${inactiveClass}`}>
                        {content}
                      </Button>
                    )}
                    {isOpen &&
                      children?.map((child) => (
                        <SubLink key={child.href} {...child} isCurrent={pathname === child.href} onClick={onNavigate} />
                      ))}
                  </li> : null
                );
              })}
            </ul>
          </section>
        ))}
      </nav>

      <div className="flex-1" />

      <Button
        isDisabled
        aria-label={me ? `Account: ${fullName || contact}` : "Account"}
        className={`h-auto w-full shrink-0 justify-start gap-3 rounded-xl border border-border-default px-2.5 py-[9px] md:h-auto [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)] ${inactiveClass}`}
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
            <Skeleton className="size-8 shrink-0 rounded-full" />
            <span className="flex flex-1 flex-col gap-2 py-1">
              <Skeleton className="h-3.5 w-24 rounded-md" />
              <Skeleton className="h-3 w-32 rounded-md" />
            </span>
          </>
        )}
        <UpDown className="m-0 h-[33px] w-4 shrink-0" />
      </Button>

      <SignOutButton />
    </div>
  );
}
