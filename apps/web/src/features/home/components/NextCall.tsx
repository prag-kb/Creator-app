import moment, { type Moment } from "moment";
import type { UpcomingCall } from "@creatorapp/shared";
import { LinkButton } from "@/components/ui";
import { PersonAvatar } from "@/features/bookings";
import { JOIN_WINDOW_MIN, callPhase, formatTime, modeLabel, relativeDay, timeUntil } from "@/lib/callTime";
import { ROUTES } from "@/lib/routes";
import { HomeCard } from "./HomeCard";

export function NextCall({ call, now }: { call: UpcomingCall; now: Moment }) {
  const phase = callPhase(call, now);
  const joinOpensAt = moment(call.startsAt).subtract(JOIN_WINDOW_MIN, "minutes");

  return (
    <HomeCard title={phase === "live" ? "Live now" : `Next call, in ${timeUntil(call.startsAt, now)}`}>
      <div className="flex items-center gap-3">
        <PersonAvatar person={call.person} className="size-10 bg-coral-soft" />
        <div>
          <p className="font-semibold">{call.person.name}</p>
          <p>
            {relativeDay(call.startsAt, now)}, {formatTime(call.startsAt)}. {modeLabel(call.mode)}, {call.durationMin} min
          </p>
        </div>
      </div>
      {phase === "scheduled" ? (
        <p className="mt-3 text-text-secondary">The join button opens at {formatTime(joinOpensAt)}.</p>
      ) : (
        <LinkButton
          href={ROUTES.dashboard}
          className="mt-4 h-10 w-full rounded-[10px] text-sm font-semibold [--button-bg:var(--color-cocoa)] [--button-fg:white]"
        >
          Go to call
        </LinkButton>
      )}
    </HomeCard>
  );
}
