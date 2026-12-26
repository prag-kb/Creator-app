import { useState } from "react";
import moment, { type Moment } from "moment";
import type { CalendarEvent, Clash, EventsOverview } from "@creatorapp/shared";
import { deleteEvent, updateEvent } from "@/api/eventsApi";
import { ErrorText } from "@/components/shared/ErrorText";
import { Button } from "@/components/ui";
import { dayBadge, formatTime, formatTimeRange } from "@/lib/callTime";
import { errorMessage } from "@/lib/errorMessage";
import { ClashNote } from "./ClashNote";

const TYPE_LABEL = { shoot: "Shoot", appointment: "Appointment", blocked: "Blocked time" };
const PRIORITY_LABEL = { high: "High priority", normal: "Normal priority", low: "Low priority" };
const smallButtonClass = "h-[35px] rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[35px]";

type EventCardProps = {
  event: CalendarEvent;
  clash: Clash | undefined;
  now: Moment;
  onEdit: () => void;
  onChanged: (overview: EventsOverview) => void;
};

export function EventCard({ event, clash, now, onEdit, onChanged }: EventCardProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const badge = dayBadge(event.startsAt, now);
  const freeSlot = clash?.freeSlot;

  async function run(action: () => Promise<EventsOverview>) {
    setIsLoading(true);
    setError("");
    try {
      onChanged(await action());
    } catch (err) {
      setError(errorMessage(err));
    }
    setIsLoading(false);
  }

  function handleDelete() {
    if (window.confirm(`Delete "${event.title}"?`)) void run(() => deleteEvent(event.id));
  }

  return (
    <li aria-label={event.title} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
      <p className="grid h-[54px] w-14 shrink-0 content-center rounded-[10px] bg-coral-light text-center">
        <span className="text-[10px] leading-[13px] font-semibold tracking-[0.5px] text-text-tertiary">{badge.day}</span>
        <span className="text-lg leading-[23px] font-semibold">{badge.date}</span>
      </p>

      <div className="grid min-w-40 flex-1 gap-1 text-[13px] leading-[17px] text-text-secondary">
        <h3 className="text-sm font-semibold break-words text-action-dark">{event.title}</h3>
        <p>
          {moment(event.startsAt).format("MMM D")}, {formatTimeRange(event.startsAt, event.endsAt)}
        </p>
        <p>
          {TYPE_LABEL[event.type]} ·{" "}
          <span className={event.priority === "high" ? "font-semibold text-coral-dark" : ""}>
            {PRIORITY_LABEL[event.priority]}
          </span>
        </p>
        {event.movedFrom && (
          <p className="font-medium text-[#8a4b06]">
            Moved from {moment(event.movedFrom).format("ddd, MMM D")}, {formatTime(event.movedFrom)}, because of a clash
          </p>
        )}
      </div>

      <div className="ml-auto flex gap-2.5">
        <Button variant="outline" isDisabled={isLoading} onPress={onEdit} className={smallButtonClass}>
          Change
        </Button>
        <Button variant="outline" isDisabled={isLoading} onPress={handleDelete} className={smallButtonClass}>
          Delete
        </Button>
      </div>

      {clash && (
        <ClashNote clash={clash}>
          {freeSlot && (
            <Button
              variant="outline"
              isDisabled={isLoading}
              onPress={() => void run(() => updateEvent(event.id, { ...event, ...freeSlot }))}
              className={smallButtonClass}
            >
              Move now
            </Button>
          )}
        </ClashNote>
      )}
      {error && <ErrorText announce className="basis-full">{error}</ErrorText>}
    </li>
  );
}
