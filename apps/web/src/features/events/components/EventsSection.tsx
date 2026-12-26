import { useState } from "react";
import type { Moment } from "moment";
import type { CalendarEvent, EventsOverview } from "@creatorapp/shared";
import { Button, Skeleton } from "@/components/ui";
import { EventCard } from "./EventCard";
import { EventForm } from "./EventForm";

type EventsSectionProps = {
  overview: EventsOverview | null; // null while loading
  error: string;
  now: Moment;
  onChanged: (overview: EventsOverview) => void;
  onRetry: () => void;
};

export function EventsSection({ overview, error, now, onChanged, onRetry }: EventsSectionProps) {
  // "new" opens an empty form, and an event opens the form to change it.
  const [editing, setEditing] = useState<CalendarEvent | "new" | null>(null);

  return (
    <section aria-labelledby="events-title" className="grid gap-3">
      <div className="flex items-center justify-between gap-3">
        <h2 id="events-title" className="text-[11px] font-semibold tracking-[0.6px] text-text-secondary">
          YOUR EVENTS
        </h2>
        <Button
          variant="outline"
          onPress={() => setEditing("new")}
          className="h-[35px] rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[35px]"
        >
          Add event
        </Button>
      </div>

      {!overview && !error && <Skeleton className="h-20 rounded-[14px]" />}
      {!overview && error && (
        <p className="text-sm">
          Couldn&apos;t load your events.{" "}
          <button type="button" onClick={onRetry} className="cursor-pointer font-semibold underline">
            Try again
          </button>
        </p>
      )}
      {overview?.events.length === 0 && (
        <p className="rounded-[14px] border border-border-default p-5 text-sm text-text-secondary">
          Add your shoots, appointments and blocked time, so calls don&apos;t clash with them.
        </p>
      )}
      {overview && overview.events.length > 0 && (
        <ul className="divide-y divide-border-default rounded-[14px] border border-border-default">
          {overview.events.map((event) => (
            <EventCard
              key={event.id}
              event={event}
              clash={overview.clashes.find((clash) => clash.id === event.id)}
              now={now}
              onEdit={() => setEditing(event)}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}

      {editing && (
        <EventForm event={editing === "new" ? null : editing} onSaved={onChanged} onClose={() => setEditing(null)} />
      )}
    </section>
  );
}
