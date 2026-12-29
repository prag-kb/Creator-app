"use client";

import { useState } from "react";
import moment from "moment";
import type { AgentChange, AgentConfirmation, UndoResult } from "@creatorapp/shared";
import { confirmAction, undoAgentRequest } from "@/api/agentApi";
import { ErrorText } from "@/components/shared/ErrorText";
import { Button } from "@/components/ui";
import { ClashNote } from "@/features/events";
import { announceCalendarChange } from "@/lib/calendarChanged";
import { formatTimeRange } from "@/lib/callTime";
import { errorMessage } from "@/lib/errorMessage";
import { useAssistant, type ChatMessage } from "./AssistantProvider";

const smallButtonClass = "h-10 rounded-[10px] px-3.5 text-[13px] font-semibold md:h-10";

const CONFIRM_TEXT = {
  delete_event: { ask: "Delete this event?", yes: "Yes, delete", done: "Deleted" },
  cancel_call: { ask: "Cancel this call?", yes: "Yes, cancel it", done: "Cancelled" },
  decline_request: { ask: "Decline this request?", yes: "Yes, decline", done: "Declined" },
};

// The agent's reply, what it really changed, and the buttons for Undo and Yes or No.
export function AgentAnswer({ message }: { message: ChatMessage }) {
  const { reply, undone, decisions } = message;
  const { updateMessage } = useAssistant();
  if (!reply) return null;

  return (
    <div className="grid gap-3">
      <p className="break-words whitespace-pre-line">{reply.reply}</p>

      {reply.changes.length > 0 && (
        <div className="grid gap-3 rounded-xl border border-border-default p-3.5">
          <ul aria-label="Changes" className="grid gap-2.5">
            {reply.changes.map((change, index) => (
              <Change key={index} change={change} />
            ))}
          </ul>
          {undone ? (
            <Undone result={undone} />
          ) : (
            <ActionButton
              label="Undo"
              action={async () => updateMessage(message.id, { undone: await undoAgentRequest(reply.requestId) })}
            />
          )}
        </div>
      )}

      {!undone &&
        reply.clashes.map((clash) => (
          <div key={clash.id} className="grid gap-1.5">
            <p className="font-semibold break-words">{clash.title}</p>
            <ClashNote clash={clash} />
          </div>
        ))}

      {reply.confirmations.map((confirmation) => (
        <Confirmation
          key={confirmation.id}
          confirmation={confirmation}
          decision={decisions?.[confirmation.id]}
          onDecide={(decision) =>
            updateMessage(message.id, { decisions: { ...decisions, [confirmation.id]: decision } })
          }
        />
      ))}
    </div>
  );
}

function Change({ change: { kind, title, before, after } }: { change: AgentChange }) {
  const label = kind === "availability" ? "Updated" : before ? "Moved" : "Added";
  return (
    <li className="text-[13px] leading-[19px]">
      <p className="font-semibold break-words">
        {label}: {title}
      </p>
      {after && <p className="text-text-secondary">{formatWhen(after)}</p>}
      {before && <p className="text-text-tertiary">Before: {formatWhen(before)}</p>}
    </li>
  );
}

function Undone({ result }: { result: UndoResult }) {
  return (
    <div role="status" className="grid gap-1 text-[13px] leading-[19px]">
      <p className="font-semibold">{result.leftAlone.length > 0 ? "Undone, except for:" : "Undone"}</p>
      {result.leftAlone.map(({ title, reason }) => (
        <p key={title} className="text-text-secondary">
          {title}. {reason === "past" ? "Its old time is already over." : "It was changed or deleted after this."}
        </p>
      ))}
    </div>
  );
}

type ConfirmationProps = {
  confirmation: AgentConfirmation;
  decision: "yes" | "no" | undefined;
  onDecide: (decision: "yes" | "no") => void;
};

function Confirmation({ confirmation, decision, onDecide }: ConfirmationProps) {
  const text = CONFIRM_TEXT[confirmation.action];
  return (
    <div role="group" aria-label={text.ask} className="grid gap-3 rounded-xl border border-border-default p-3.5">
      <div className="text-[13px] leading-[19px]">
        <p className="font-semibold">{text.ask}</p>
        <p className="break-words">{confirmation.title}</p>
        <p className="text-text-secondary">{formatWhen(confirmation)}</p>
        {!decision && <p className="mt-1 text-text-secondary">You can&apos;t undo this here.</p>}
      </div>
      {decision ? (
        <p role="status" className="text-[13px] font-semibold">
          {decision === "yes" ? text.done : "Nothing changed"}
        </p>
      ) : (
        <div className="flex flex-wrap items-start gap-2.5">
          <ActionButton
            label={text.yes}
            action={async () => {
              await confirmAction(confirmation);
              onDecide("yes");
            }}
          />
          <Button variant="outline" onPress={() => onDecide("no")} className={smallButtonClass}>
            No
          </Button>
        </div>
      )}
    </div>
  );
}

// Changes the calendar, then lets the page behind the chat load it again.
function ActionButton({ label, action }: { label: string; action: () => Promise<void> }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handlePress() {
    setIsLoading(true);
    setError("");
    try {
      await action();
      announceCalendarChange();
    } catch (err) {
      setError(errorMessage(err));
    }
    setIsLoading(false);
  }

  return (
    <div className="grid justify-items-start gap-1.5">
      <Button variant="outline" isDisabled={isLoading} onPress={() => void handlePress()} className={smallButtonClass}>
        {label}
      </Button>
      {error && <ErrorText announce>{error}</ErrorText>}
    </div>
  );
}

function formatWhen({ startsAt, endsAt }: { startsAt: string; endsAt: string }) {
  return `${moment(startsAt).format("ddd, MMM D")}, ${formatTimeRange(startsAt, endsAt)}`;
}
