"use client";

import { useState, type FormEvent } from "react";
import moment from "moment";
import {
  PmButton,
  PmCheckbox,
  PmDescription,
  PmLabel,
  PmModal,
  PmRadio,
  PmRadioGroup,
  PmTextArea,
  PmTextField,
} from "@/components/ui";
import { Check, Wallet } from "@/components/icons";
import { useFetch } from "@/hooks/useFetch";
import { formatRupees, formatTime, modeLabel } from "@/lib/callTime";
import { declineRequest } from "@/api/bookingsApi";
import { DECLINE_MESSAGE_MAX, declineFormSchema } from "@purplemerit/shared";
import type { BookingsOverview, CallRequest, DeclineReason } from "@purplemerit/shared";
import { firstNameOf } from "./CallParts";

/** C36's reason chips, in Figma's order. */
const REASONS: { value: DeclineReason; label: string }[] = [
  { value: "not-available", label: "I’m not available then" },
  { value: "not-offered", label: "Not something I offer" },
  { value: "fully-booked", label: "Fully booked this week" },
  { value: "other", label: "Other" },
];

const outlineButtonClass =
  "h-[42px] rounded-[10px] border border-border-default px-[18px] text-sm font-semibold md:h-[42px] " +
  "[--button-bg:var(--color-surface-raised)] [--button-bg-hover:var(--color-surface-muted)] [--button-fg:var(--color-action-dark)]";

type DeclineRequestModalProps = {
  request: CallRequest;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Called with the updated overview once the decline went through (C32 toast). */
  onDeclined: (overview: BookingsOverview) => void;
  /** Called when the API refuses the decline (e.g. the request expired meanwhile). */
  onFailed: () => void;
};

/**
 * C36 — Calls: Decline · Fan (Modal). 560 wide, radius 18, padding 28, over a 45% dark scrim.
 * Opens with Figma's state: "I’m not available then" picked and "Send my booking link" ticked.
 * The parent remounts it on every open (key), so each one starts fresh.
 */
export function DeclineRequestModal({ request, isOpen, onOpenChange, onDeclined, onFailed }: DeclineRequestModalProps) {
  const [reason, setReason] = useState<DeclineReason>("not-available");
  const [message, setMessage] = useState("");
  const [sendBookingLink, setSendBookingLink] = useState(true);
  const decline = useFetch(declineRequest);

  const firstName = firstNameOf(request.person);
  const start = moment(request.startsAt);
  const parsed = declineFormSchema.safeParse({ reason, message, sendBookingLink });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (decline.loading || !parsed.success) return;
    const result = await decline.execute(request.id, parsed.data);
    if (result.ok) onDeclined(result.data);
    else onFailed();
  }

  return (
    <PmModal.Backdrop
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable={!decline.loading}
      isKeyboardDismissDisabled={decline.loading}
      className="bg-[#18171d]/45"
    >
      <PmModal.Container placement="center" scroll="outside" className="sm:p-6">
        <PmModal.Dialog className="w-full gap-[18px] rounded-[18px] bg-white p-5 shadow-[0_8px_24px_rgb(0_0_0/0.2)] sm:w-[560px] sm:max-w-none sm:p-7">
          <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-[18px]">
            <div className="flex items-center gap-3">
              <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
                <PmModal.Heading className="text-[19px] leading-[25px] font-semibold text-action-dark">
                  Decline {firstName}’s request?
                </PmModal.Heading>
                <p className="text-[13px] leading-[17px] text-text-secondary">
                  {start.format("ddd, MMM D")} · {formatTime(start)} · {modeLabel(request.mode)} · {request.durationMin} min
                  {" · "}
                  {formatRupees(request.price)}
                </p>
              </div>
              <PmButton
                isIconOnly
                aria-label="Close"
                isDisabled={decline.loading}
                onPress={() => onOpenChange(false)}
                className="-mr-2 size-8 min-w-0 rounded-lg text-[15px] font-normal text-text-secondary md:size-8 [--button-bg:transparent] [--button-bg-hover:#f5f6f9]"
              >
                ✕
              </PmButton>
            </div>

            <PmRadioGroup
              value={reason}
              onChange={(value) => setReason(value as DeclineReason)}
              orientation="horizontal"
              className="flex flex-col gap-2"
            >
              <PmLabel className="text-[13px] leading-[17px] font-semibold text-text-primary">Reason</PmLabel>
              <div className="flex flex-wrap items-start gap-2">
                {REASONS.map((item) => (
                  <PmRadio key={item.value} value={item.value} className="group">
                    <PmRadio.Content className="h-[33px] gap-0 rounded-full border border-border-default bg-white px-3 text-[13px] leading-[17px] font-medium text-text-primary group-data-[selected=true]:h-[31px] group-data-[selected=true]:border-0 group-data-[selected=true]:bg-action-dark group-data-[selected=true]:text-white data-[focus-visible=true]:ring-2 data-[focus-visible=true]:ring-border-focus data-[focus-visible=true]:ring-offset-2">
                      {item.label}
                    </PmRadio.Content>
                  </PmRadio>
                ))}
              </div>
            </PmRadioGroup>

            <PmTextField value={message} onChange={setMessage} className="flex flex-col gap-1.5">
              <PmLabel className="flex gap-1.5 text-[13px] leading-[17px] font-semibold text-text-primary">
                Message for {firstName}
                <span className="font-normal text-[#8a8a96]">(optional)</span>
              </PmLabel>
              <PmDescription className="text-xs leading-[17px] text-text-secondary">
                {firstName} will see this. A short note on why helps.
              </PmDescription>
              <div className="flex flex-col gap-2.5 rounded-[10px] border-[1.5px] border-border-default bg-white px-3.5 pt-3 pb-2.5 focus-within:border-action-dark">
                {/* Figma opens with the cursor in the message box. */}
                <PmTextArea
                  autoFocus
                  rows={2}
                  maxLength={DECLINE_MESSAGE_MAX}
                  placeholder={`e.g. “So sorry ${firstName}, I’m travelling that day — would love to chat another time!”`}
                  className="min-h-[42px] w-full resize-none rounded-none border-0 bg-transparent p-0 text-sm leading-[21px] text-action-dark shadow-none outline-none placeholder:text-[#a09fa8] hover:bg-transparent focus:shadow-none focus:ring-0 sm:text-sm"
                />
                <span aria-hidden="true" className="self-end text-[11px] leading-[14px] text-[#8a8a96]">
                  {message.length} / {DECLINE_MESSAGE_MAX}
                </span>
              </div>
            </PmTextField>

            <PmCheckbox
              isSelected={sendBookingLink}
              onChange={setSendBookingLink}
              className="[--accent-foreground:var(--color-text-inverse)] [--accent:var(--color-action-dark)]"
            >
              <PmCheckbox.Content className="items-start gap-2.5">
                <PmCheckbox.Control className="mt-px size-[18px] rounded-[5px]">
                  <PmCheckbox.Indicator>
                    {({ isSelected }) => (isSelected ? <Check className="relative size-3 text-white" /> : null)}
                  </PmCheckbox.Indicator>
                </PmCheckbox.Control>
                <span className="flex flex-col gap-0.5">
                  <span className="text-sm leading-[18px] font-medium text-action-dark">
                    Send my booking link so {firstName} can pick another time
                  </span>
                  <span className="text-xs leading-4 font-normal text-text-secondary">
                    They’ll see your open times for the next 30 days.
                  </span>
                </span>
              </PmCheckbox.Content>
            </PmCheckbox>

            {/* Figma's wording for Priya ("her"); the demo data has no pronouns. */}
            <p className="flex items-start gap-2 rounded-[10px] bg-[#f5f6f9] px-3 py-2.5 text-xs leading-[17px] text-text-primary">
              <Wallet className="mt-px size-3.5 shrink-0" />
              {firstName} gets her {formatRupees(request.price)} back automatically. The slot opens up for others.
            </p>

            <div className="flex gap-2.5 sm:justify-end">
              <PmButton
                isDisabled={decline.loading}
                onPress={() => onOpenChange(false)}
                className={`flex-1 sm:flex-none ${outlineButtonClass}`}
              >
                Cancel
              </PmButton>
              <PmButton
                type="submit"
                isDisabled={!parsed.success}
                isPending={decline.loading}
                className="h-10 flex-1 rounded-[10px] px-[18px] text-sm font-semibold sm:flex-none md:h-10 [--button-bg:#d94848] [--button-bg-hover:#c23d3d] [--button-fg:var(--color-text-inverse)]"
              >
                Decline request
              </PmButton>
            </div>
          </form>
        </PmModal.Dialog>
      </PmModal.Container>
    </PmModal.Backdrop>
  );
}
