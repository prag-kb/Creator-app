"use client";

import { useEffect, useState } from "react";
import { PmSkeleton } from "@/components/ui";
import { useFetch } from "@/hooks/useFetch";
import { getBookingsOverview } from "@/api/bookingsApi";
import type { BookingsOverview } from "@purplemerit/shared";
import { BookingsIntro } from "./BookingsIntro";
import { CallsDashboard } from "./CallsDashboard";

/** Loading placeholder: the C1 layout's blocks (header, stats row, two columns). */
function BookingsSkeleton() {
  return (
    <div aria-busy="true" className="@container flex flex-col gap-8 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
      <span className="sr-only">Loading bookings…</span>
      <div className="flex flex-col gap-2">
        <PmSkeleton className="h-[31px] w-40 rounded-md" />
        <PmSkeleton className="h-[18px] w-full max-w-[460px] rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-6 @lg:grid-cols-2 @4xl:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <PmSkeleton key={card} className="h-[134px] rounded-[7px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <PmSkeleton className="h-11 w-[166px] rounded-xl" />
          <PmSkeleton className="h-[227px] rounded-[14px]" />
          <PmSkeleton className="h-[197px] rounded-[14px]" />
        </div>
        <div className="flex flex-col gap-4">
          <PmSkeleton className="h-[277px] rounded-[14px]" />
          <PmSkeleton className="h-[191px] rounded-[14px]" />
        </div>
      </div>
    </div>
  );
}

/** /bookings — C0 intro (BookingsIntro) until bookings are set up, then the C1 calls dashboard. */
export function BookingsHome() {
  const load = useFetch(getBookingsOverview);
  // Each mutation returns the whole overview; the newest one replaces what was loaded.
  const [latest, setLatest] = useState<BookingsOverview | null>(null);
  const overview = latest ?? load.data;

  const runLoad = load.execute;
  useEffect(() => {
    void runLoad();
  }, [runLoad]);

  if (!overview) return <BookingsSkeleton />;
  if (!overview.isSetUp) return <BookingsIntro />;
  return <CallsDashboard overview={overview} onOverviewChange={setLatest} />;
}
