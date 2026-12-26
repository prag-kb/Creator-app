"use client";

import type { BookingsOverview, ProfileSummary } from "@creatorapp/shared";
import { getBookingsOverview } from "@/api/bookingsApi";
import { LoadError } from "@/components/shared/LoadError";
import { Skeleton } from "@/components/ui";
import { BookingsIntro } from "@/features/bookings";
import { useLoad } from "@/hooks/useLoad";
import { useMe } from "@/hooks/useMe";
import { useNow } from "@/hooks/useNow";
import { callPhase, greeting } from "@/lib/callTime";
import { AssistantPanel } from "./AssistantPanel";
import { BookingLink } from "./BookingLink";
import { Earnings } from "./Earnings";
import { LaterCalls } from "./LaterCalls";
import { NextCall } from "./NextCall";
import { Totals } from "./Totals";

export function CreatorHome() {
  const { data: overview, error, reload } = useLoad(getBookingsOverview);
  const me = useMe();

  if (!overview && error) return <LoadError message={error} onRetry={reload} />;
  if (!overview || !me) return <HomeSkeleton />;
  // A new creator has no hours yet, so help them set those first.
  if (!overview.isSetUp) return <BookingsIntro />;
  return <Dashboard overview={overview} profile={me.profile} />;
}

// This is its own component because useNow reads the clock, which Next.js
// only allows in the browser, after the data has loaded.
function Dashboard({ overview, profile }: { overview: BookingsOverview; profile: ProfileSummary | null }) {
  const now = useNow();
  const calls = overview.upcoming.filter((call) => callPhase(call, now) !== "ended");
  const [nextCall, ...laterCalls] = calls;

  return (
    <div className="@container grid gap-6 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-8">
      <header>
        <h1 className="text-2xl font-semibold">
          {greeting(now)}, {profile?.firstName ?? "there"}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">{now.format("dddd, D MMMM")}</p>
      </header>

      <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="grid grid-cols-1 gap-6">
          <AssistantPanel requests={overview.requests} calls={calls} now={now} />
          <Totals stats={overview.stats} />
        </div>
        <div className="grid grid-cols-1 gap-4">
          {nextCall && <NextCall call={nextCall} now={now} />}
          {laterCalls.length > 0 && <LaterCalls calls={laterCalls} />}
          <Earnings stats={overview.stats} now={now} />
          {profile && <BookingLink username={profile.username} />}
        </div>
      </div>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-6 px-4 pt-6 sm:px-6 lg:px-10 lg:pt-8">
      <span className="sr-only">Loading your home page…</span>
      <Skeleton className="h-14 w-64 rounded-md" />
      <Skeleton className="h-96 rounded-3xl" />
    </div>
  );
}
