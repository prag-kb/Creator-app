import type { Moment } from "moment";
import moment from "moment";
import type { CallRequest, UpcomingCall } from "@creatorapp/shared";
import { LinkButton } from "@/components/ui";
import { ModeTabs, QuestionForm } from "@/features/assistant";
import { PersonAvatar, RespondInChip } from "@/features/bookings";
import { formatRupees, formatTime, modeLabel } from "@/lib/callTime";
import { ROUTES } from "@/lib/routes";

type AssistantPanelProps = { requests: CallRequest[]; calls: UpcomingCall[]; now: Moment };

export function AssistantPanel({ requests, calls, now }: AssistantPanelProps) {
  const callsToday = calls.filter((call) => moment(call.startsAt).isSame(now, "day")).length;

  return (
    <section aria-labelledby="assistant-title" className="ai-panel grid gap-5 rounded-3xl p-4 sm:p-6">
      <div>
        <h2 id="assistant-title" className="text-lg font-semibold">
          AI assistant
        </h2>
        <p className="text-sm text-text-secondary">Changes your calendar and answers from your documents</p>
      </div>

      <p>{summary(callsToday, requests.length)}</p>

      {requests.length > 0 && (
        <ul className="divide-y divide-border-default rounded-2xl bg-white">
          {requests.map((request) => (
            <RequestRow key={request.id} request={request} now={now} />
          ))}
        </ul>
      )}

      <div className="grid gap-3">
        <ModeTabs />
        <QuestionForm />
      </div>
    </section>
  );
}

function RequestRow({ request, now }: { request: CallRequest; now: Moment }) {
  return (
    <li className="flex flex-wrap items-center gap-3 p-4 text-sm">
      <PersonAvatar person={request.person} className="size-8 bg-coral-soft" />
      <div className="min-w-44 flex-1">
        <p className="font-semibold">{request.person.name}</p>
        <p className="text-text-secondary">
          {moment(request.startsAt).format("ddd D MMM")}, {formatTime(request.startsAt)}. {modeLabel(request.mode)},{" "}
          {request.durationMin} min
        </p>
      </div>
      <p className="font-semibold">{formatRupees(request.price)}</p>
      <RespondInChip request={request} now={now} />
      <LinkButton
        href={ROUTES.dashboard}
        aria-label={`Review ${request.person.name}'s request`}
        className="h-10 rounded-[10px] border border-border-default px-4 text-sm font-semibold [--button-bg:white] [--button-fg:var(--color-cocoa)]"
      >
        Review
      </LinkButton>
    </li>
  );
}

function summary(callsToday: number, requests: number) {
  const calls =
    callsToday === 0
      ? "You have no more calls today."
      : `You have ${callsToday} ${callsToday === 1 ? "call" : "calls"} today.`;
  if (requests === 0) return `${calls} Nothing is waiting for your answer.`;
  return `${calls} ${requests} ${requests === 1 ? "request is" : "requests are"} waiting for your answer.`;
}
