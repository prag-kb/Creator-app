"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AppLogo } from "@/components/shared/AppLogo";
import { Button, Drawer } from "@/components/ui";
import { AssistantProvider } from "@/features/assistant";
import { CallAlerts } from "@/features/bookings";
import { Sidebar } from "./Sidebar";

const DESKTOP_QUERY = "(min-width: 1024px)";

export function DashboardShell({ children }: { children: ReactNode }) {
  const [isMenuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia(DESKTOP_QUERY);
    const close = () => desktop.matches && setMenuOpen(false);
    desktop.addEventListener("change", close);
    return () => desktop.removeEventListener("change", close);
  }, []);

  return (
    <div className="min-h-dvh bg-white">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-[266px] border-r border-border-default lg:block">
        <Sidebar />
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-border-default bg-coral-light px-4 sm:px-6 lg:hidden">
        <AppLogo />
        <Button
          isIconOnly
          aria-label="Open menu"
          onPress={() => setMenuOpen(true)}
          className="size-10 min-w-0 flex-col gap-[5px] rounded-[10px] border border-border-default md:size-10 [--button-bg-hover:var(--color-surface-muted)] [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-text-primary)]"
        >
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
          <span aria-hidden="true" className="h-0.5 w-[18px] rounded-full bg-current" />
        </Button>
      </header>

      <Drawer.Backdrop isOpen={isMenuOpen} onOpenChange={setMenuOpen} className="lg:hidden">
        <Drawer.Content placement="left">
          <Drawer.Dialog aria-label="Menu" className="w-[266px] max-w-[85vw] bg-coral-light p-0 sm:w-[266px]">
            <Sidebar onNavigate={() => setMenuOpen(false)} />
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>

      <AssistantProvider>
        {/* The space at the bottom keeps the Ask AI button off the last row. */}
        <main className="min-w-0 pb-16 lg:pl-[260px]">{children}</main>
      </AssistantProvider>

      <CallAlerts />
    </div>
  );
}
