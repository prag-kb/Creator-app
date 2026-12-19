"use client";

import { useEffect, useState } from "react";
import moment from "moment";
import {
  parseDate,
  type CalendarDate,
  type DateValue,
} from "@internationalized/date";
import {
  PmButton,
  PmInput,
  PmLabel,
  PmModal,
  PmRangeCalendar,
  PmTextField,
} from "@/components/ui";
import { Calendar, CaretLeft, CaretRight, Warning } from "@/components/icons";
import { getBookingsOverview } from "@/api/bookingsApi";
import { demoNow } from "@/constants/bookingsDemo";
import { useFetch } from "@/hooks/useFetch";
import { formatTime, modeLabel } from "@/lib/callTime";
import { unavailableDaysSchema } from "@/schemas/availability";
import type { UnavailableDays } from "@/types/bookings";

type UnavailableDaysModalProps = {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  /** Blocks already in the draft: shown greyed in the calendar and not selectable. */
  existing: UnavailableDays[];
  onAdd: (days: UnavailableDays) => void;
};

/** C27 — "Add unavailable days" modal. Adding a block only changes the draft; "Save availability" saves it. */
export function UnavailableDaysModal({
  isOpen,
  onOpenChange,
  existing,
  onAdd,
}: UnavailableDaysModalProps) {
  return (
    <PmModal.Backdrop
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      variant="transparent"
      className="bg-[#18171d]/45"
    >
      {/* Figma C27: 60px from the top of the screen. */}
      <PmModal.Container
        placement="top"
        scroll="outside"
        className="p-4 sm:p-6 sm:pt-[60px]"
      >
        <PmModal.Dialog className="w-full max-w-none rounded-[18px] bg-white p-5 shadow-[0_8px_24px_rgb(0_0_0/0.2)] sm:w-[560px] sm:p-7">
          {/* The dialog mounts on open, so each open starts with an empty selection. */}
          <AddUnavailableDaysForm
            existing={existing}
            onClose={() => onOpenChange(false)}
            onAdd={onAdd}
          />
        </PmModal.Dialog>
      </PmModal.Container>
    </PmModal.Backdrop>
  );
}

/** "Oct 15–18", "Oct 30–Nov 2", "Oct 15". */
function formatDayRange(from: string, to: string): string {
  const start = moment(from);
  const end = moment(to);
  if (start.isSame(end, "day")) return start.format("MMM D");
  return `${start.format("MMM D")}–${end.format(start.isSame(end, "month") ? "D" : "MMM D")}`;
}

type Picked = { from: string; to: string };

function AddUnavailableDaysForm({
  existing,
  onClose,
  onAdd,
}: {
  existing: UnavailableDays[];
  onClose: () => void;
  onAdd: (days: UnavailableDays) => void;
}) {
  const [today] = useState(() => parseDate(demoNow().format("YYYY-MM-DD")));
  const [focused, setFocused] = useState<CalendarDate>(today);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [note, setNote] = useState("");
  const { data: overview, execute: loadOverview } =
    useFetch(getBookingsOverview);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const isInBlock = (date: DateValue) => {
    const iso = date.toString();
    return existing.some((block) => block.from <= iso && iso <= block.to);
  };

  // Existing blocks in the month on screen, so the greyed days are explained (Figma's line under the calendar).
  const monthStart = moment(focused.toString())
    .startOf("month")
    .format("YYYY-MM-DD");
  const monthEnd = moment(focused.toString())
    .endOf("month")
    .format("YYYY-MM-DD");
  const blocksThisMonth = existing.filter(
    (block) => block.from <= monthEnd && block.to >= monthStart,
  );

  const affectedCalls = picked
    ? (overview?.upcoming ?? []).filter((call) => {
        const day = moment(call.startsAt).format("YYYY-MM-DD");
        return picked.from <= day && day <= picked.to;
      })
    : [];

  const values = picked ? { ...picked, note } : null;
  const isValid =
    values !== null && unavailableDaysSchema.safeParse(values).success;
  const dayCount = picked
    ? moment(picked.to).diff(moment(picked.from), "days") + 1
    : 0;

  function confirm() {
    if (!values || !isValid) return;
    onAdd({
      id: `off-${moment().valueOf()}`,
      from: values.from,
      to: values.to,
      note: values.note.trim(),
    });
    onClose();
  }

  return (
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <PmModal.Heading className="text-xl leading-[26px] font-semibold text-[#18171d]">
            Add unavailable days
          </PmModal.Heading>
          <p className="text-[13px] leading-[17px] text-text-secondary">
            Pick the days you’re not available. No one can book you on these
            days.
          </p>
        </div>
        <PmButton
          isIconOnly
          aria-label="Close"
          onPress={onClose}
          className="-mt-0.5 -mr-1.5 size-6 min-w-0 rounded-md p-0 text-[15px] font-normal text-text-secondary [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)] [--button-bg:transparent]"
        >
          ✕
        </PmButton>
      </div>

      <div className="rounded-xl border border-[#e6e3de] p-3 sm:p-4">
        <PmRangeCalendar
          aria-label="Unavailable days"
          firstDayOfWeek="mon"
          minValue={today}
          isDateUnavailable={isInBlock}
          focusedValue={focused}
          onFocusChange={setFocused}
          value={
            picked
              ? { start: parseDate(picked.from), end: parseDate(picked.to) }
              : null
          }
          onChange={(range) =>
            range &&
            setPicked({
              from: range.start.toString(),
              to: range.end.toString(),
            })
          }
          className="w-full max-w-none"
        >
          {/* Figma: 14px carets on the edges of an 18px row, both drawn alike (no greyed-out "previous"), 6px above the weekdays. */}
          <PmRangeCalendar.Header className="mb-1.5 h-[18px] px-0 pb-0">
            <PmRangeCalendar.NavButton
              slot="previous"
              className="-m-[5px] size-6 text-text-secondary data-[disabled=true]:opacity-100"
            >
              <CaretLeft className="size-3.5" />
            </PmRangeCalendar.NavButton>
            <PmRangeCalendar.Heading className="text-center text-sm leading-[18px] font-semibold text-[#18171d]" />
            <PmRangeCalendar.NavButton
              slot="next"
              className="-m-[5px] size-6 text-text-secondary data-[disabled=true]:opacity-100"
            >
              <CaretRight className="size-3.5" />
            </PmRangeCalendar.NavButton>
          </PmRangeCalendar.Header>
          <PmRangeCalendar.Grid>
            <PmRangeCalendar.GridHeader>
              {(weekday) => (
                <PmRangeCalendar.HeaderCell className="h-6 pb-0 text-[11px] leading-6 font-medium text-[#8a8a96]">
                  {/* Figma's two-letter weekdays: Mo Tu We… */}
                  {weekday.slice(0, 2)}
                </PmRangeCalendar.HeaderCell>
              )}
            </PmRangeCalendar.GridHeader>
            <PmRangeCalendar.GridBody>
              {(date) => (
                <PmRangeCalendar.Cell
                  date={date}
                  className="m-0 my-[3px] h-9 transform-none rounded-none no-underline will-change-auto data-[disabled=true]:opacity-100 data-[outside-month=true]:invisible data-[selected=true]:bg-border-default data-[unavailable=true]:opacity-100 [&>span]:aspect-auto [&>span]:h-9 [&>span]:rounded-none [&>span]:bg-transparent [&>span]:text-[13px] [&>span]:font-normal [&>span]:text-[#18171d] data-[disabled=true]:[&>span]:text-[#bebdc4] data-[selected=true]:[&>span]:font-semibold data-[selection-end=true]:[&>span]:bg-[#18171d] data-[selection-end=true]:[&>span]:text-white data-[selection-start=true]:[&>span]:bg-[#18171d] data-[selection-start=true]:[&>span]:text-white data-[unavailable=true]:[&>span]:text-[#8a8a96]! [&>span]:transform-none [&>span]:will-change-auto data-[selection-start=true]:rounded-l-lg data-[selection-start=true]:[&>span]:rounded-l-lg data-[selection-end=true]:rounded-r-lg data-[selection-end=true]:[&>span]:rounded-r-lg"
                />
              )}
            </PmRangeCalendar.GridBody>
          </PmRangeCalendar.Grid>
        </PmRangeCalendar>
        {blocksThisMonth.map((block) => (
          <p
            key={block.id}
            className="mt-0.5 text-[11px] leading-[14px] text-[#8a8a96]"
          >
            {formatDayRange(block.from, block.to)} is already unavailable
            {block.note ? ` (${block.note})` : ""}
          </p>
        ))}
      </div>

      {picked && (
        <p className="flex items-center gap-2 rounded-[10px] bg-[#f3f2f0] px-3 py-2.5 text-[13px] leading-[17px] font-semibold text-[#18171d]">
          <Calendar className="size-3.5 shrink-0" />
          {picked.from === picked.to
            ? moment(picked.from).format("ddd, MMM D")
            : `${moment(picked.from).format("ddd, MMM D")} – ${moment(picked.to).format("ddd, MMM D")}`}{" "}
          · {dayCount} {dayCount === 1 ? "day" : "days"} unavailable
        </p>
      )}

      <PmTextField
        value={note}
        onChange={setNote}
        className="flex flex-col gap-1.5"
      >
        <PmLabel className="text-xs leading-4 font-semibold text-text-primary">
          Note for yourself (optional)
        </PmLabel>
        <PmInput className="h-10 rounded-[10px] border border-[#e6e3de] px-3 text-sm text-[#18171d] shadow-none" />
      </PmTextField>

      {affectedCalls.length > 0 && (
        <div className="flex flex-col gap-2.5 rounded-xl bg-[#fff4e5] px-4 py-3.5">
          <p className="flex items-center gap-2 text-[13px] leading-[17px] font-semibold text-[#b06810]">
            <Warning className="size-3.5 shrink-0" />
            {affectedCalls.length} booked{" "}
            {affectedCalls.length === 1 ? "call falls" : "calls fall"} on these
            days
          </p>
          {affectedCalls.map((call) => (
            <p key={call.id} className="flex flex-wrap items-baseline gap-x-2">
              <span className="text-[13px] font-semibold text-[#18171d]">
                {call.person.name}
              </span>
              <span className="text-xs text-text-secondary">
                {moment(call.startsAt).format("ddd, MMM D")} ·{" "}
                {formatTime(call.startsAt)} · {modeLabel(call.mode)}
              </span>
            </p>
          ))}
          <p className="text-[13px] leading-[19px] text-[#b06810]">
            These calls stay booked. If you can’t make one, cancel it from
            Upcoming — they’ll get your booking link to pick another time.
          </p>
        </div>
      )}

      <div className="flex flex-wrap justify-end gap-2.5">
        <PmButton
          onPress={onClose}
          className="h-[42px] rounded-[10px] border border-[#e6e3de] px-[18px] text-sm font-semibold [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)] [--button-bg:white] [--button-fg:#18171d]"
        >
          Cancel
        </PmButton>
        <PmButton
          isDisabled={!isValid}
          onPress={confirm}
          className="h-10 rounded-[10px] px-[18px] text-sm font-semibold [--button-bg-hover:var(--color-action-dark-hover)] [--button-bg-pressed:var(--color-action-dark-hover)] [--button-bg:#18171d] [--button-fg:white] disabled:opacity-100 disabled:[--button-bg:#eceae7] disabled:[--button-fg:#a09fa8]"
        >
          Add unavailable days
        </PmButton>
      </div>
    </div>
  );
}
