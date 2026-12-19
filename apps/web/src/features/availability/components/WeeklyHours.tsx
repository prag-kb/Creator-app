"use client";

import { useState } from "react";
import moment from "moment";
import {
  PmButton,
  PmCheckbox,
  PmListBox,
  PmPopover,
  PmSelect,
} from "@/components/ui";
import { Check, ChevronDown, Shield } from "@/components/icons";
import { formatHoursRange, formatTimeOfDay } from "@/lib/callTime";
import { newTimeRangeSchema } from "@purplemerit/shared";
import type {
  TimeOfDay,
  TimeRange,
  Weekday,
  WeeklyHours as WeeklySchedule,
} from "@purplemerit/shared";

/** Figma lists the week Monday → Sunday. */
const WEEK_ORDER: Weekday[] = [1, 2, 3, 4, 5, 6, 0];

/** C25's time lists: every 30 minutes, 12:00 AM → 11:30 PM. */
const TIMES: TimeOfDay[] = Array.from({ length: 48 }, (_, index) =>
  moment
    .utc(0)
    .add(index * 30, "minutes")
    .format("HH:mm"),
);

/** Small text button (Copy) and the bordered "+" square. */
const copyButtonClass =
  "h-auto min-w-0 rounded-none px-0 text-xs font-medium text-[#8a8a96] [--button-bg:transparent] [--button-bg-hover:transparent] [--button-bg-pressed:transparent] aria-expanded:font-semibold aria-expanded:text-[#18171d] disabled:opacity-100";
const squareButtonClass =
  "min-w-0 rounded-lg border border-border-default p-0 font-medium text-text-primary [--button-bg:transparent] [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)]";
const darkButtonClass =
  "[--button-bg:#18171d] [--button-bg-hover:var(--color-action-dark-hover)] [--button-bg-pressed:var(--color-action-dark-hover)] [--button-fg:white] disabled:opacity-100 disabled:[--button-bg:#eceae7] disabled:[--button-fg:#a09fa8]";
/** C25 / C26 / C26b draw their new pieces (editor, time list, Copy popover) in warm greys, unlike C5's page. */
const warmBorderClass = "border-[#e6e3de]";
/** C25 time list row: 31px tall (7 + 17 + 7), 2px apart. */
const TIME_ROW_STEP = 33;

function addMinutes(time: TimeOfDay, minutes: number): TimeOfDay {
  return moment(time, "HH:mm").add(minutes, "minutes").format("HH:mm");
}

/** A time inside (or at the edge of) one of the day's ranges: C25 greys it out as "In use". */
function isInUse(time: TimeOfDay, ranges: TimeRange[]): boolean {
  return ranges.some((range) => range.start <= time && time <= range.end);
}

function sameHours(a: TimeRange[], b: TimeRange[]): boolean {
  return (
    a.length === b.length &&
    a.every(
      (range, index) =>
        range.start === b[index].start && range.end === b[index].end,
    )
  );
}

function sortRanges(ranges: TimeRange[]): TimeRange[] {
  return [...ranges].sort((a, b) => a.start.localeCompare(b.start));
}

/**
 * The range a new "+" row starts with. Figma (C25): an hour after the day's last range, two hours
 * long (6:00 PM end → 7:00 – 9:00 PM); otherwise the first free slot. Null when the day is full.
 */
function suggestRange(ranges: TimeRange[]): TimeRange | null {
  const schema = newTimeRangeSchema(ranges);
  const preferred = ranges.length
    ? addMinutes(ranges[ranges.length - 1].end, 60)
    : "10:00";
  for (const length of [120, 60, 30]) {
    for (const start of [preferred, ...TIMES]) {
      const range = { start, end: addMinutes(start, length) };
      if (TIMES.includes(range.end) && schema.safeParse(range).success)
        return range;
    }
  }
  return null;
}

/** "Mon, Wed, Thu and Fri" (C26b). */
function joinDays(names: string[]): string {
  return names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

type WeeklyHoursProps = {
  weekly: WeeklySchedule;
  onChange: (weekly: WeeklySchedule) => void;
};

/**
 * C5 "Weekly hours" card: a row per day (checkbox on / off, ranges, "+", Copy), with C25's inline
 * "+ Add hours" editor and C26 / C26b's Copy popover. Ticking an unavailable day opens the editor.
 */
export function WeeklyHours({ weekly, onChange }: WeeklyHoursProps) {
  const [editing, setEditing] = useState<{
    day: Weekday;
    range: TimeRange;
  } | null>(null);
  const [copyFrom, setCopyFrom] = useState<Weekday | null>(null);

  function setDays(days: Weekday[], ranges: TimeRange[]) {
    const next = { ...weekly };
    for (const day of days) next[day] = sortRanges(ranges);
    onChange(next);
  }

  function startAdding(day: Weekday) {
    const range = suggestRange(weekly[day]);
    if (range) setEditing({ day, range });
  }

  function toggleDay(day: Weekday, isOn: boolean) {
    if (isOn) return startAdding(day);
    if (editing?.day === day) setEditing(null);
    setDays([day], []);
  }

  function confirmEditing() {
    if (!editing) return;
    setDays([editing.day], [...weekly[editing.day], editing.range]);
    setEditing(null);
  }

  return (
    <section className="@container flex flex-col gap-[18px] rounded-[14px] border border-border-default p-4 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 className="text-base leading-[21px] font-semibold text-[#18171d]">
          Weekly hours
        </h2>
        <p className="text-[13px] leading-[18px] text-text-secondary">
          Set when you’re free. Fans and brands book from these hours — you
          approve every request. Brand calls follow your AI agent’s hours while
          it’s on.
        </p>
      </div>

      <ul className="flex flex-col divide-y divide-border-default">
        {WEEK_ORDER.map((day) => {
          const ranges = weekly[day];
          const isEditing = editing?.day === day;
          const isOn = ranges.length > 0 || isEditing;
          return (
            <li
              key={day}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-3 @lg:grid-cols-[136px_minmax(0,1fr)_auto]"
            >
              <PmCheckbox
                isSelected={isOn}
                onChange={(checked) => toggleDay(day, checked)}
                className="[--accent-hover:#18171d] [--accent:#18171d]"
              >
                <PmCheckbox.Content className="gap-4">
                  <PmCheckbox.Control
                    className={`size-5 rounded-[5px] shadow-none ${isOn ? "" : "border-[1.5px] border-border-strong"}`}
                  >
                    <PmCheckbox.Indicator className="size-[13px] text-white">
                      <Check className="size-[13px]" />
                    </PmCheckbox.Indicator>
                  </PmCheckbox.Control>
                  <span
                    className={`w-[100px] text-sm leading-[18px] ${isOn ? "font-semibold text-[#18171d]" : "font-medium text-[#8a8a96]"}`}
                  >
                    {moment.weekdays(day)}
                  </span>
                </PmCheckbox.Content>
              </PmCheckbox>

              {/* Below @lg the ranges drop under the day name; from @lg they sit between the name and Copy, as in Figma. */}
              <div className="col-span-2 flex min-w-0 flex-wrap items-center gap-2 @lg:col-span-1 @lg:col-start-2 @lg:row-start-1">
                {!isOn && (
                  <span className="text-[13px] leading-[17px] text-[#8a8a96]">
                    Unavailable
                  </span>
                )}
                {ranges.map((range) => (
                  <span
                    key={range.start}
                    className="rounded-lg border border-border-strong bg-white px-3 py-[7px] text-[13px] leading-[17px] font-medium whitespace-nowrap text-[#18171d]"
                  >
                    {formatHoursRange(range)}
                  </span>
                ))}
                {isEditing ? (
                  <AddHoursEditor
                    dayRanges={ranges}
                    value={editing.range}
                    onChange={(range) => setEditing({ day, range })}
                    onConfirm={confirmEditing}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  ranges.length > 0 && (
                    <PmButton
                      isIconOnly
                      aria-label={`Add hours on ${moment.weekdays(day)}`}
                      isDisabled={!suggestRange(ranges)}
                      onPress={() => startAdding(day)}
                      className={`size-[30px] text-base ${squareButtonClass}`}
                    >
                      +
                    </PmButton>
                  )
                )}
              </div>

              <div className="col-start-2 row-start-1 flex justify-self-end @lg:col-start-3">
                <CopyHours
                  day={day}
                  weekly={weekly}
                  isOpen={copyFrom === day}
                  onOpenChange={(isOpen) => setCopyFrom(isOpen ? day : null)}
                  onCopy={(days) => {
                    setDays(days, weekly[day]);
                    setCopyFrom(null);
                  }}
                />
              </div>
            </li>
          );
        })}
      </ul>

      <p className="flex gap-2.5 rounded-[10px] bg-[#f5f6f9] px-3.5 py-3 text-xs leading-[18px] text-text-primary">
        <Shield className="size-3.5 shrink-0" />
        Changes to your hours only apply to new bookings — calls already booked
        won’t change. Every request needs your approval, and unanswered requests
        expire after 48h or 2h before the call.
      </p>
    </section>
  );
}

type AddHoursEditorProps = {
  dayRanges: TimeRange[];
  value: TimeRange;
  onChange: (range: TimeRange) => void;
  onConfirm: () => void;
  onCancel: () => void;
};

/** C25 — the new "start – end ✓ ✕" row. ✓ stays disabled while the range is invalid (no error copy in Figma). */
function AddHoursEditor({
  dayRanges,
  value,
  onChange,
  onConfirm,
  onCancel,
}: AddHoursEditorProps) {
  const isValid = newTimeRangeSchema(dayRanges).safeParse(value).success;
  const endTimes = TIMES.filter((time) => time > value.start);

  function changeStart(start: TimeOfDay) {
    if (value.end > start) return onChange({ start, end: value.end });
    const later = TIMES.filter((time) => time > start);
    onChange({ start, end: later[1] ?? later[0] ?? value.end });
  }

  return (
    <div className="flex min-h-[42px] flex-wrap items-center gap-1.5 rounded-[10px] bg-[#f3f2f0] px-1.5 py-1">
      <TimeSelect
        label="Start time"
        value={value.start}
        times={TIMES}
        dayRanges={dayRanges}
        onChange={changeStart}
      />
      <span className="text-[13px] leading-[17px] text-text-secondary">–</span>
      <TimeSelect
        label="End time"
        value={value.end}
        times={endTimes}
        dayRanges={dayRanges}
        onChange={(end) => onChange({ start: value.start, end })}
      />
      <PmButton
        isIconOnly
        aria-label="Add these hours"
        isDisabled={!isValid}
        onPress={onConfirm}
        className={`size-7 min-w-0 rounded-lg p-0 ${darkButtonClass}`}
      >
        <Check className="size-3.5" />
      </PmButton>
      <PmButton
        isIconOnly
        aria-label="Cancel"
        onPress={onCancel}
        className={`size-7 min-w-0 rounded-lg border p-0 text-[11px] font-medium text-text-secondary [--button-bg-hover:white] [--button-bg-pressed:white] [--button-bg:transparent] ${warmBorderClass}`}
      >
        ✕
      </PmButton>
    </div>
  );
}

type TimeSelectProps = {
  label: string;
  value: TimeOfDay;
  times: TimeOfDay[];
  dayRanges: TimeRange[];
  onChange: (time: TimeOfDay) => void;
};

/**
 * C25 time dropdown: 30-minute list showing six rows, opened with the chosen time third from the top
 * (6:00 PM · 6:30 PM · ✓ 7:00 PM), times already in the day's hours greyed out as "In use".
 */
function TimeSelect({
  label,
  value,
  times,
  dayRanges,
  onChange,
}: TimeSelectProps) {
  // Runs after React Aria has scrolled the focused (chosen) row into view, so this position wins.
  function scrollToChosen(list: HTMLDivElement | null) {
    if (!list) return;
    const frame = requestAnimationFrame(() => {
      list.scrollTop = Math.max(0, times.indexOf(value) - 2) * TIME_ROW_STEP;
    });
    return () => cancelAnimationFrame(frame);
  }

  return (
    <PmSelect
      aria-label={label}
      value={value}
      onChange={(key) => key !== null && onChange(String(key))}
      disabledKeys={times.filter((time) => isInUse(time, dayRanges))}
      className="group/time w-[92px]"
    >
      <PmSelect.Trigger
        className={`h-[33px] min-h-0 w-full items-center gap-1.5 rounded-lg border bg-white px-2.5 py-0 text-[13px] font-medium text-[#18171d] shadow-none group-data-[open=true]/time:h-[34px] group-data-[open=true]/time:border-[1.5px] group-data-[open=true]/time:border-[#18171d] ${warmBorderClass}`}
      >
        <PmSelect.Value className="flex-1 text-start text-[13px] leading-[17px]">
          {formatTimeOfDay(value)}
        </PmSelect.Value>
        <PmSelect.Indicator className="static m-0 size-[11px] rotate-0 text-text-secondary data-[open=true]:rotate-0">
          <ChevronDown className="size-[11px]" />
        </PmSelect.Indicator>
      </PmSelect.Trigger>
      {/* Figma C25: the list's left edge on the trigger's, its top 45px below it. */}
      <PmSelect.Popover
        placement="bottom start"
        offset={45}
        className={`w-[190px] min-w-0 rounded-[10px] border bg-white px-1.5 pt-1.5 pb-2.5 shadow-[0_8px_24px_rgb(0_0_0/0.14)] ${warmBorderClass}`}
      >
        <PmListBox
          ref={scrollToChosen}
          aria-label={label}
          className="max-h-[196px] overflow-y-auto p-0 [&>*+*]:mt-0.5"
        >
          {times.map((time) => (
            <PmListBox.Item
              key={time}
              id={time}
              textValue={formatTimeOfDay(time)}
              className="h-[31px] min-h-0 gap-0 rounded-md px-2.5 py-[7px] text-[13px] leading-[17px] font-normal text-[#18171d] hover:bg-[#f3f2f0] data-[disabled=true]:opacity-100 data-[focused=true]:bg-[#f3f2f0] data-[selected=true]:bg-[#f3f2f0] data-[selected=true]:font-semibold"
            >
              {({ isSelected, isDisabled }) => (
                <>
                  <span
                    className={`flex-1 ${isDisabled ? "text-[#bebdc4]" : ""}`}
                  >
                    {formatTimeOfDay(time)}
                  </span>
                  {isDisabled && (
                    <span className="text-[10px] leading-[13px] font-medium text-[#bebdc4]">
                      In use
                    </span>
                  )}
                  {isSelected && <Check className="size-3 text-[#18171d]" />}
                </>
              )}
            </PmListBox.Item>
          ))}
        </PmListBox>
        <p
          className={`mt-0.5 border-t pt-0.5 text-[11px] leading-[14px] text-[#8a8a96] ${warmBorderClass}`}
        >
          Times already in your hours are greyed out.
        </p>
      </PmSelect.Popover>
    </PmSelect>
  );
}

type CopyHoursProps = {
  day: Weekday;
  weekly: WeeklySchedule;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onCopy: (days: Weekday[]) => void;
};

/** "Copy" on a day row and its C26 popover (right edge on Copy's, top 47px below it, as in C26 and C26b). Inactive on an unavailable day (nothing to copy). */
function CopyHours({
  day,
  weekly,
  isOpen,
  onOpenChange,
  onCopy,
}: CopyHoursProps) {
  return (
    <PmPopover isOpen={isOpen} onOpenChange={onOpenChange}>
      <PmButton
        isDisabled={weekly[day].length === 0}
        className={copyButtonClass}
      >
        Copy
      </PmButton>
      <PmPopover.Content
        placement="bottom end"
        offset={47}
        className={`w-[280px] max-w-[calc(100vw-32px)] overflow-y-auto overscroll-contain rounded-xl border bg-white p-0 shadow-[0_8px_24px_rgb(0_0_0/0.16)] ${warmBorderClass}`}
      >
        <PmPopover.Dialog className="p-4 outline-none">
          {/* Mounted on open, so the ticks reset each time. */}
          <CopyHoursForm
            day={day}
            weekly={weekly}
            onCancel={() => onOpenChange(false)}
            onCopy={onCopy}
          />
        </PmPopover.Dialog>
      </PmPopover.Content>
    </PmPopover>
  );
}

/**
 * C26 / C26b — "Copy {Day}’s hours to". Days that already match are ticked but disabled ("Same hours",
 * plus C26b's note); unavailable days say "Turns it on". Other weekdays start ticked (C26: Tue–Fri);
 * with none left, the other days that have hours do (C26b: Saturday).
 */
function CopyHoursForm({
  day,
  weekly,
  onCancel,
  onCopy,
}: {
  day: Weekday;
  weekly: WeeklySchedule;
  onCancel: () => void;
  onCopy: (days: Weekday[]) => void;
}) {
  const source = weekly[day];
  const targets = WEEK_ORDER.filter((target) => target !== day);
  const matching = targets.filter((target) =>
    sameHours(weekly[target], source),
  );
  const [picked, setPicked] = useState<Weekday[]>(() => {
    const open = targets.filter((target) => !matching.includes(target));
    const weekdays = open.filter((target) => target >= 1 && target <= 5);
    return weekdays.length
      ? weekdays
      : open.filter((target) => weekly[target].length > 0);
  });

  const copyLabel =
    picked.length === 1
      ? `Copy to ${moment.weekdays(picked[0])}`
      : `Copy to ${picked.length} days`;

  return (
    <div className="flex flex-col gap-2.5">
      <PmPopover.Heading className="text-sm leading-[18px] font-semibold text-[#18171d]">
        Copy {moment.weekdays(day)}’s hours to
      </PmPopover.Heading>
      <p className="text-xs leading-4 text-text-secondary">
        {source.map(formatHoursRange).join(", ")}
      </p>
      {matching.length > 0 && (
        <p className="rounded-lg bg-[#f3f2f0] px-2.5 py-2 text-xs leading-4 text-text-primary">
          {joinDays(matching.map((target) => moment.weekdaysShort(target)))}{" "}
          {matching.length === 1 ? "already has" : "already have"} these hours —
          nothing to copy there.
        </p>
      )}

      {targets.map((target) => {
        const isMatching = matching.includes(target);
        const isPicked = picked.includes(target);
        const isTicked = isMatching || isPicked;
        return (
          <PmCheckbox
            key={target}
            isSelected={isTicked}
            isDisabled={isMatching}
            onChange={(checked) =>
              setPicked((current) =>
                checked
                  ? [...current, target]
                  : current.filter((item) => item !== target),
              )
            }
            className={`data-[disabled=true]:opacity-100 ${isMatching ? "[--accent:#f3f2f0]" : "[--accent-hover:#18171d] [--accent:#18171d]"}`}
          >
            <PmCheckbox.Content className="w-full gap-2.5 py-1">
              <PmCheckbox.Control
                className={`size-[18px] rounded-[5px] shadow-none ${isTicked && !isMatching ? "" : "border border-border-strong"}`}
              >
                <PmCheckbox.Indicator
                  className={`size-3 ${isMatching ? "text-[#bebdc4]" : "text-white"}`}
                >
                  <Check className="size-3" />
                </PmCheckbox.Indicator>
              </PmCheckbox.Control>
              <span
                className={`flex-1 text-[13px] leading-[17px] font-medium ${isMatching ? "text-[#8a8a96]" : "text-text-primary"}`}
              >
                {moment.weekdays(target)}
              </span>
              {isMatching ? (
                <span className="text-[11px] font-medium text-[#8a8a96]">
                  Same hours
                </span>
              ) : (
                weekly[target].length === 0 && (
                  <span className="text-[11px] font-medium text-[#8a8a96]">
                    Turns it on
                  </span>
                )
              )}
            </PmCheckbox.Content>
          </PmCheckbox>
        );
      })}

      <p className="text-[11px] leading-[14px] text-[#8a8a96]">
        Replaces the hours on the days you pick.
      </p>
      <div className="flex justify-end gap-2">
        <PmButton
          onPress={onCancel}
          className={`h-[35px] rounded-[10px] border px-3.5 text-[13px] font-semibold [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)] [--button-bg:white] [--button-fg:#18171d] ${warmBorderClass}`}
        >
          Cancel
        </PmButton>
        <PmButton
          isDisabled={picked.length === 0}
          onPress={() => onCopy(picked)}
          className={`h-[33px] rounded-[10px] px-3.5 text-[13px] font-semibold ${darkButtonClass}`}
        >
          {copyLabel}
        </PmButton>
      </div>
    </div>
  );
}
