import { AuthModalProvider } from "@/context/AuthModalProvider";
import { LandingHeader } from "./components/LandingHeader";
import { LandingHero } from "./components/LandingHero";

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
