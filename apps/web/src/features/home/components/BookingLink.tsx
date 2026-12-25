import { useState } from "react";
import { SITE_DOMAIN } from "@/lib/brand";
import { HomeCard } from "./HomeCard";

export function BookingLink({ username }: { username: string }) {
  const [isCopied, setIsCopied] = useState(false);
  const link = `${SITE_DOMAIN}/${username}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`https://${link}`);
      setIsCopied(true);
    } catch {
      // The browser blocked copying. The link is on screen, so it can be selected by hand.
    }
  }

  return (
    <HomeCard title="Your booking link">
      <div className="flex items-center gap-2 rounded-[10px] bg-coral-light p-1.5 pl-3">
        <p className="min-w-0 flex-1 truncate font-medium">{link}</p>
        <button
          type="button"
          onClick={copy}
          className="h-10 cursor-pointer rounded-lg border border-border-default bg-white px-3.5 font-semibold"
        >
          {isCopied ? "Copied" : "Copy"}
        </button>
      </div>
    </HomeCard>
  );
}
