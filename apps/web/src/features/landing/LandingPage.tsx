import { AuthModalProvider } from "@/features/auth/AuthModalProvider";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";

/** "Landing Page — Lo-Fi (Dummy)". Sign In / Join as a Creator open the auth modal over it. */
export function LandingPage() {
  return (
    <AuthModalProvider>
      <div className="font-lofi">
        <LandingHeader />
        <main>
          <LandingHero />
        </main>
      </div>
    </AuthModalProvider>
  );
}
