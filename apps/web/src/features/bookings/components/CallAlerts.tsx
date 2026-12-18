"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import moment from "moment";
import { usePathname } from "next/navigation";
import { PmButton } from "@/components/ui";
import { VideoCamera } from "@/components/icons";
import { getBookingsOverview } from "@/api/bookingsApi";
import { initialOf } from "@/constants/bookingsDemo";
import { useFetch } from "@/hooks/useFetch";
import { useNow } from "@/hooks/useNow";
import { callPhase, modeLabel, timeUntil } from "@/lib/callTime";
import type { UpcomingCall } from "@/types/bookings";

const STORAGE_KEY = "pm.callAlerts.v1";
const SNOOZE_MIN = 5;

/** Dismissed alerts ("callId:phase") and snoozes (callId → ISO time), kept for the tab like the demo data. */
type AlertMemory = { dismissed: string[]; snoozedUntil: Record<string, string> };

function readMemory(): AlertMemory {
  if (typeof window === "undefined") return { dismissed: [], snoozedUntil: {} };
  const saved = sessionStorage.getItem(STORAGE_KEY);
  return saved ? (JSON.parse(saved) as AlertMemory) : { dismissed: [], snoozedUntil: {} };
}

const secondaryButtonClass =
  "h-[35px] flex-1 rounded-[10px] border border-border-default px-3.5 text-[13px] font-semibold md:h-[35px] " +
  "[--button-bg-hover:var(--color-surface-muted)] [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-action-dark)]";
/** "Open lobby" / "Join now": no lobby or call screen in Figma, so shown but inactive. */
const primaryButtonClass =
  "h-[33px] flex-1 gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold text-white md:h-[33px] disabled:opacity-100";

/**
 * C51 — upcoming call (10 min before) and C51b — call started: a 360-wide card top-right of any
 * dashboard page (no scrim). It follows the first upcoming call in its join window or live, from the
 * Bookings overview (refetched on every page change) and a 15s clock.
 */
export function CallAlerts() {
  const pathname = usePathname();
  const { data, execute } = useFetch(getBookingsOverview);

  useEffect(() => {
    void execute();
  }, [execute, pathname]);

  // No calls before bookings are set up (C0), so no alerts either. The alert itself mounts only once
  // the data has loaded in the browser, so the clock is never read during the server render.
  if (!data?.isSetUp) return null;
  return <CallAlert upcoming={data.upcoming} />;
}

/** The alert for the first call in its join window or live, if any. */
function CallAlert({ upcoming }: { upcoming: UpcomingCall[] }) {
  const now = useNow(15_000);
  const [memory, setMemory] = useState(readMemory);

  function remember(next: AlertMemory) {
    setMemory(next);
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  }

  const call = [...upcoming]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .find((item) => {
      const phase = callPhase(item, now);
      return phase === "joinable" || phase === "live";
    });
  if (!call) return null;

  const phase = callPhase(call, now);
  const snoozedUntil = memory.snoozedUntil[call.id];
  const isSnoozed = phase === "joinable" && snoozedUntil !== undefined && now.isBefore(snoozedUntil);
  if (memory.dismissed.includes(`${call.id}:${phase}`) || isSnoozed) return null;

  const dismiss = () => remember({ ...memory, dismissed: [...memory.dismissed, `${call.id}:${phase}`] });
  // Back in 5 minutes, or when the call starts if that's sooner (C51b then shows).
  const snooze = () =>
    remember({
      ...memory,
      snoozedUntil: {
        ...memory.snoozedUntil,
        [call.id]: moment.min(now.clone().add(SNOOZE_MIN, "minutes"), moment(call.startsAt)).toISOString(),
      },
    });

  return phase === "live" ? (
    <AlertCard call={call} eyebrow={<LiveNow />} title={`${firstName(call)} is waiting — your call has started`} onClose={dismiss}>
      <PmButton onPress={dismiss} className={secondaryButtonClass}>
        Dismiss
      </PmButton>
      <PmButton isDisabled className={`${primaryButtonClass} [--button-bg:#d94848]`}>
        <VideoCamera className="m-0 size-3.5" />
        Join now
      </PmButton>
    </AlertCard>
  ) : (
    <AlertCard
      call={call}
      eyebrow={
        <span className="text-[11px] leading-[14px] font-semibold tracking-[0.4px] text-text-secondary">
          STARTS IN {timeUntil(call.startsAt, now).toUpperCase()}
        </span>
      }
      title={`Your call with ${firstName(call)} is coming up`}
      onClose={dismiss}
    >
      <PmButton onPress={snooze} className={secondaryButtonClass}>
        Remind me in {SNOOZE_MIN} min
      </PmButton>
      <PmButton isDisabled className={`${primaryButtonClass} [--button-bg:var(--color-action-dark)]`}>
        <VideoCamera className="m-0 size-3.5" />
        Open lobby
      </PmButton>
    </AlertCard>
  );
}

function firstName(call: UpcomingCall): string {
  return call.person.name.trim().split(/\s+/)[0];
}

/** C51b eyebrow: 8px red dot + "LIVE NOW". */
function LiveNow() {
  return (
    <span className="flex items-center gap-1.5">
      <span aria-hidden="true" className="size-2 rounded-full bg-[#d94848]" />
      <span className="text-[11px] leading-[14px] font-semibold tracking-[0.4px] text-[#be2828]">LIVE NOW</span>
    </span>
  );
}

/** "Call notification (top-right)": 360 wide, r16, 16 padding, 12 gaps, shadow 0 12 32 @18%. */
function AlertCard({
  call,
  eyebrow,
  title,
  onClose,
  children,
}: {
  call: UpcomingCall;
  eyebrow: ReactNode;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const { person } = call;
  return (
    <section
      aria-label="Call alert"
      aria-live="polite"
      className="fixed inset-x-4 top-4 z-40 flex flex-col gap-3 rounded-2xl border border-border-default bg-white p-4 shadow-[0_12px_32px_rgb(0_0_0/0.18)] sm:inset-x-auto sm:top-6 sm:right-6 sm:w-[360px]"
    >
      <div className="flex items-start gap-3">
        {person.avatarUrl ? (
          <Image src={person.avatarUrl} alt="" width={40} height={40} className="size-10 shrink-0 rounded-full object-cover" />
        ) : (
          <span
            aria-hidden="true"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#f5f6f9] text-[15px] font-semibold text-text-primary"
          >
            {initialOf(person.name)}
          </span>
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
          {eyebrow}
          <h2 className="text-[15px] leading-5 font-semibold text-action-dark">{title}</h2>
          <p className="text-xs leading-4 text-text-secondary">
            {person.name} · {modeLabel(call.mode)} · {call.durationMin} min
          </p>
        </div>
        <PmButton
          isIconOnly
          aria-label="Close"
          onPress={onClose}
          className="-mt-1 -mr-1.5 size-6 min-w-0 rounded-md text-[13px] leading-none font-medium md:size-6 [--button-bg:transparent] [--button-bg-hover:var(--color-surface-muted)] [--button-fg:#8a8a96]"
        >
          ✕
        </PmButton>
      </div>
      <div className="flex items-start gap-2">{children}</div>
    </section>
  );
}
