"use client";

import type { ComponentType, ReactNode, SVGProps } from "react";
import type { Moment } from "moment";
import { PmButton, PmDrawer } from "@/components/ui";
import { Calendar, Phone, VideoCamera, Wallet } from "@/components/icons";
import { formatRupees, formatSlot, modeLabel } from "@/lib/callTime";
import type { CallRequest } from "@purplemerit/shared";
import { PersonAvatar, RespondInChip, firstNameOf, otherRequestsText } from "./CallParts";

type RequestDetailsPanelProps = {
  request: CallRequest;
  now: Moment;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  isAccepting: boolean;
  onAccept: () => void;
  /** Opens C36 (the panel closes first, as in Figma). */
  onDecline: () => void;
};

/** One "Call" / "When" / "Payment" row: 32px grey icon tile + label, value and an optional note. */
function DetailRow({
  icon: Icon,
  label,
  value,
  note,
}: {
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  label: string;
  value: string;
  note?: ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#f5f6f9] text-text-primary">
        <Icon className="size-[15px]" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-xs leading-4 text-text-secondary">{label}</span>
        <span className="text-sm leading-[18px] font-semibold text-action-dark">{value}</span>
        {note && <span className="text-xs leading-[17px] text-[#8a8a96]">{note}</span>}
      </div>
    </div>
  );
}

/**
 * C23 — Calls: View details · Fan request (Side panel). 500 wide from the right (full width on
 * phones), padding 28, over a 22% dark scrim. Decline opens C36; Accept accepts and closes.
 */
export function RequestDetailsPanel({
  request,
  now,
  isOpen,
  onOpenChange,
  isAccepting,
  onAccept,
  onDecline,
}: RequestDetailsPanelProps) {
  const firstName = firstNameOf(request.person);

  return (
    <PmDrawer.Backdrop isOpen={isOpen} onOpenChange={onOpenChange} className="bg-[#18171d]/[0.22]">
      <PmDrawer.Content placement="right">
        <PmDrawer.Dialog className="w-full max-w-none gap-5 overflow-y-auto rounded-none bg-white p-5 shadow-[-8px_0_32px_rgb(0_0_0/0.16)] sm:w-[500px] sm:p-7">
          <PmDrawer.Header className="flex flex-row items-start gap-3.5 p-0">
            <PersonAvatar person={request.person} className="size-[52px] bg-[#f5f6f9] text-xl text-text-primary" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <PmDrawer.Heading className="text-[19px] leading-[25px] font-semibold text-action-dark">
                {request.person.name}
              </PmDrawer.Heading>
              <p className="text-[13px] leading-[17px] text-text-secondary">
                {request.person.handle} · {request.fanSince}
              </p>
              <div className="flex flex-wrap gap-1.5">
                <span className="inline-flex h-[22px] items-center rounded-full bg-[#f5f6f9] px-2.5 text-[11px] leading-[14px] font-medium text-text-primary">
                  {request.history}
                </span>
                <RespondInChip request={request} now={now} />
              </div>
            </div>
            <PmButton
              isIconOnly
              aria-label="Close"
              onPress={() => onOpenChange(false)}
              className="-mt-1.5 -mr-2 size-8 min-w-0 rounded-lg text-base font-normal text-text-secondary md:size-8 [--button-bg:transparent] [--button-bg-hover:#f5f6f9]"
            >
              ✕
            </PmButton>
          </PmDrawer.Header>

          <hr className="border-border-default" />

          <PmDrawer.Body className="m-0 flex flex-1 flex-col gap-5 overflow-visible p-0">
            <div className="flex flex-col gap-3.5">
              <DetailRow
                icon={request.mode === "video" ? VideoCamera : Phone}
                label="Call"
                value={`${modeLabel(request.mode)} call · ${request.durationMin} min`}
              />
              <DetailRow
                icon={Calendar}
                label="When"
                value={`${formatSlot(request)} IST`}
                note={
                  request.otherRequestsForSlot > 0 &&
                  `${otherRequestsText(request.otherRequestsForSlot)} — the first one you accept gets the slot`
                }
              />
              <DetailRow
                icon={Wallet}
                label="Payment"
                value={`${formatRupees(request.price)} paid`}
                note={`Held safely until you accept. Refunded to ${firstName} automatically if you decline.`}
              />
            </div>

            <div className="flex flex-col gap-1.5 rounded-xl bg-[#f5f6f9] px-4 py-3.5">
              <span className="text-xs leading-4 font-semibold text-text-secondary">Message from {firstName}</span>
              <p className="text-sm leading-[21px] text-text-primary">“{request.fullMessage}”</p>
            </div>
          </PmDrawer.Body>

          <PmDrawer.Footer className="mt-0 flex justify-end gap-2.5 border-t border-border-default p-0 pt-4">
            <PmButton
              isDisabled={isAccepting}
              onPress={onDecline}
              className="h-[42px] flex-1 rounded-[10px] border border-[#d94848] px-[18px] text-sm font-semibold sm:flex-none md:h-[42px] [--button-bg:var(--color-surface-raised)] [--button-bg-hover:#fff5f5] [--button-fg:#d94848]"
            >
              Decline
            </PmButton>
            <PmButton
              isPending={isAccepting}
              onPress={onAccept}
              className="h-10 flex-1 rounded-[10px] px-[18px] text-sm font-semibold sm:flex-none md:h-10 [--button-bg:var(--color-action-dark)] [--button-bg-hover:var(--color-action-dark-hover)] [--button-fg:var(--color-text-inverse)]"
            >
              Accept
            </PmButton>
          </PmDrawer.Footer>
        </PmDrawer.Dialog>
      </PmDrawer.Content>
    </PmDrawer.Backdrop>
  );
}
