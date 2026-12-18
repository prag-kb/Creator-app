"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PmButton, PmDrawer } from "@/components/ui";
import { CallAlerts } from "@/features/bookings";
import { Sidebar } from "./Sidebar";

/** Tailwind's `lg`: from here the sidebar is a fixed rail, below it a drawer. */
const DESKTOP_QUERY = "(min-width: 1024px)";

/**
 * Every dashboard page: the Figma sidebar fixed on the left from `lg` (Main starts at x 260, as in C1),
 * a top bar with a menu button below `lg` that opens the same sidebar in a drawer, the C51 / C51b call
 * alerts. Pages show their own confirmation nudges (shared StatusToast).
 * Pages set their own padding: it differs per frame (C0 40, C1 32, C5 28 at the top).
 */
export function DashboardShell({ children }: { children: ReactNode }) {
  const [isMenuOpen, setMenuOpen] = useState(false);

  // Growing past `lg` with the drawer open would leave its scroll lock behind: close it.
  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const close = () => desktop.matches && setMenuOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return (
    <div className="min-h-dvh bg-white">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[266px] border-r border-[#c0bebc] lg:block">
        <Sidebar />
      </aside>

      {/* Mobile / tablet top bar (no Figma frame): the sidebar's logo row + a menu button. */}
      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-default bg-[#f5f6f9] px-4 sm:px-6 lg:hidden">
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="size-6 shrink-0 rounded-md bg-action-dark" />
          <span className="text-base leading-6 font-semibold text-text-primary">Creators.app</span>
        </div>
        {/* No menu ("List") icon in Figma: three 2px bars drawn in CSS. */}
        <PmButton
          isIconOnly
          aria-label="Open menu"
          onPress={() => setMenuOpen(true)}
          className="size-10 min-w-0 flex-col gap-[5px] rounded-[10px] border border-border-default md:size-10 [--button-bg-hover:var(--color-surface-muted)] [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)]"
        >
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
        </PmButton>
      </header>

      <PmDrawer.Backdrop isOpen={isMenuOpen} onOpenChange={setMenuOpen} className="lg:hidden">
        <PmDrawer.Content placement="left">
          <PmDrawer.Dialog aria-label="Menu" className="w-[266px] max-w-[85vw] bg-[#f5f6f9] p-0 sm:w-[266px]">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </PmDrawer.Dialog>
        </PmDrawer.Content>
      </PmDrawer.Backdrop>

      <main className="min-w-0 lg:pl-[260px]">{children}</main>

      <CallAlerts />
    </div>
  );
}
