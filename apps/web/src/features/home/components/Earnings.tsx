import type { Moment } from "moment";
import type { BookingStats } from "@creatorapp/shared";
import { formatRupees } from "@/lib/callTime";
import { HomeCard } from "./HomeCard";

export function Earnings({ stats, now }: { stats: BookingStats; now: Moment }) {
  const lastMonth = now.clone().subtract(1, "month").format("MMMM");
  return (
    <HomeCard title={`Earned from calls in ${now.format("MMMM")}`}>
      <p className="text-[28px] leading-9 font-semibold">{formatRupees(stats.earnedThisMonth)}</p>
      <p className="mt-1 font-medium text-[#24752a]">
        +{stats.earnedChangePct}% on {lastMonth}
      </p>
    </HomeCard>
  );
}
