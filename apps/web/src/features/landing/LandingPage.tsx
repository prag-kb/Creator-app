import { AuthModalProvider } from "@/context/AuthModalProvider";
import { LandingHeader } from "./components/LandingHeader";
import { LandingHero } from "./components/LandingHero";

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
