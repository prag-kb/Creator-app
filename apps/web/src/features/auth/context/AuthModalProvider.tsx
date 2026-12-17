"use client";

import { createContext, use, useCallback, useMemo, useState, type ReactNode } from "react";
import { AuthModal } from "../components/AuthModal";

type AuthModalContextValue = {
  open: () => void;
  close: () => void;
};

const AuthModalContext = createContext<AuthModalContextValue | null>(null);

/** Holds the sign-in modal's open state so any trigger on the page can open it. */
export function AuthModalProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  // Bumped on every open so the modal remounts and always starts at the first step.
  const [session, setSession] = useState(0);
  const open = useCallback(() => {
    setSession((count) => count + 1);
    setIsOpen(true);
  }, []);
  const close = useCallback(() => setIsOpen(false), []);
  const value = useMemo(() => ({ open, close }), [open, close]);

  return (
    <AuthModalContext value={value}>
      {children}
      <AuthModal key={session} isOpen={isOpen} onOpenChange={setIsOpen} />
    </AuthModalContext>
  );
}

export function useAuthModal() {
  const context = use(AuthModalContext);
  if (!context) throw new Error("useAuthModal must be used inside <AuthModalProvider>");
  return context;
}
