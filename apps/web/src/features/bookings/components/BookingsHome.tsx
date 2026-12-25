"use client";

import { LoadError } from "@/components/shared/LoadError";
import { Skeleton } from "@/components/ui";
import { useLoad } from "@/hooks/useLoad";
import { getBookingsOverview } from "@/api/bookingsApi";
import { BookingsIntro } from "./BookingsIntro";
import { CallsDashboard } from "./CallsDashboard";

function BookingsSkeleton() {
  return (
    <div aria-busy="true" className="@container flex flex-col gap-8 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
      <span className="sr-only">Loading bookings…</span>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-[31px] w-40 rounded-md" />
        <Skeleton className="h-[18px] w-full max-w-[460px] rounded-md" />
      </div>
      <div className="grid grid-cols-1 gap-6 @lg:grid-cols-2 @4xl:grid-cols-4">
        {[0, 1, 2, 3].map((card) => (
          <Skeleton key={card} className="h-[134px] rounded-[7px]" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 @4xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-5">
          <Skeleton className="h-11 w-[166px] rounded-xl" />
          <Skeleton className="h-[227px] rounded-[14px]" />
          <Skeleton className="h-[197px] rounded-[14px]" />
        </div>
        <div className="flex flex-col gap-4">
          <Skeleton className="h-[277px] rounded-[14px]" />
          <Skeleton className="h-[191px] rounded-[14px]" />
        </div>
      </div>
    </div>
  );
}

export function BookingsHome() {
  const { data: overview, setData: setOverview, error, reload } = useLoad(getBookingsOverview);

  if (!overview && error) return <LoadError message={error} onRetry={reload} />;
  if (!overview) return <BookingsSkeleton />;
  if (!overview.isSetUp) return <BookingsIntro />;
  return <CallsDashboard overview={overview} onOverviewChange={setOverview} onReload={reload} />;
}
