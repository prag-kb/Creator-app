"use client";

import { useEffect, useState } from "react";
import moment, { type Moment } from "moment";
import { Button, ToggleButton, ToggleButtonGroup } from "@/components/ui";
import {
  Bell,
  Calendar,
  CaretRight,
  Check,
  Clock,
  Handshake,
  Phone,
  VideoCamera,
} from "@/components/icons";
import { useNow } from "@/hooks/useNow";
import {
  JOIN_WINDOW_MIN,
  callEnd,
  callPhase,
  dayBadge,
  formatRupees,
  formatSlot,
  formatTime,
  formatTimeRange,
  modeLabel,
  relativeDay,
  timeSince,
  timeUntil,
  type CallPhase,
} from "@/lib/callTime";
import { acceptRequest, cancelAllUpcoming, confirmTime, undoDecline } from "@/api/bookingsApi";
import { getEvents } from "@/api/eventsApi";
import { ClashNote, EventsSection } from "@/features/events";
import { useLoad } from "@/hooks/useLoad";
import type {
  BookingsOverview,
  CallMode,
  CallRequest,
  Clash,
  EventsOverview,
  UpcomingCall,
} from "@creatorapp/shared";
import { PersonAvatar, RespondInChip, firstNameOf, otherRequestsText } from "./CallParts";
import { StatusToast } from "@/components/shared/StatusToast";
import { DeclineRequestModal } from "./DeclineRequestModal";
import { RequestDetailsPanel } from "./RequestDetailsPanel";
import { ResetDemoButton } from "./ResetDemoButton";

const TICK_MS = 15_000;

const darkButtonVars =
  "[--button-bg:var(--color-action-dark)] [--button-bg-hover:var(--color-action-dark-hover)] [--button-fg:var(--color-text-inverse)]";
const outlineButtonVars =
  "border border-border-default [--button-bg:var(--color-surface-raised)] [--button-bg-hover:var(--color-surface-muted)] [--button-fg:var(--color-action-dark)]";
const smallButtonClass = "h-[35px] gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[35px]";
const textLinkClass =
  "h-auto min-w-0 gap-1 rounded-md px-0 font-medium text-text-primary md:h-auto [--button-bg:transparent] [--button-bg-hover:transparent] hover:underline";

function ModeIcon({ mode, className }: { mode: CallMode; className: string }) {
  const Icon = mode === "video" ? VideoCamera : Phone;
  return <Icon className={className} />;
}

function modeAndDuration(call: Pick<UpcomingCall, "mode" | "durationMin">): string {
  return `${modeLabel(call.mode)} · ${call.durationMin} min`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}


function PageHeader({ onReset }: { onReset: (overview: BookingsOverview) => void }) {
  return (
    <header className="flex flex-col gap-4 @3xl:flex-row @3xl:items-center @3xl:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="text-2xl leading-[31px] font-semibold text-action-dark">Calls</h1>
        <p className="text-sm leading-[18px] text-text-secondary">
          Answer requests from fans and brands, and join your upcoming calls.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <ResetDemoButton onReset={onReset} />
        <Button className={`h-10 gap-2 rounded-[10px] px-[18px] text-sm font-semibold md:h-10 ${darkButtonVars}`}>
          <Handshake className="size-4" />
          Schedule a brand call
        </Button>
      </div>
    </header>
  );
}

function SummaryCards({ overview, upcoming, now }: { overview: BookingsOverview; upcoming: UpcomingCall[]; now: Moment }) {
  const fromFans = overview.requests.filter((request) => request.booker === "fan").length;
  const fromBrands = overview.requests.length - fromFans;
  const weekEnd = now.clone().add(7, "days");
  const thisWeek = upcoming.filter((call) => moment(call.startsAt).isBefore(weekEnd)).length;
  const next = upcoming[0];
  const cardClass = "flex min-w-0 flex-col gap-2 rounded-[14px] border border-border-default";
  const labelClass = "flex items-start gap-2 text-[13px] leading-[17px] font-medium text-text-secondary";
  const valueClass = "text-2xl leading-[31px] font-semibold text-action-dark";
  const noteClass = "text-xs leading-4 text-text-tertiary";

  return (
    <section aria-label="Summary" className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <div className={`p-3 ${cardClass}`}>
          <span className={labelClass}>
            <Bell className="mt-px size-4 shrink-0 text-text-primary" />
            Needs your response
          </span>
          <span className={valueClass}>{twoDigits(overview.requests.length)}</span>
          <span className={noteClass}>
            {fromFans} from fans · {fromBrands} from brands
          </span>
        </div>
        <div className={`p-3 ${cardClass}`}>
          <span className={labelClass}>
            <Calendar className="mt-px size-4 shrink-0 text-text-primary" />
            Upcoming this week
          </span>
          <span className={valueClass}>{twoDigits(thisWeek)}</span>
          {next && (
            <span className={noteClass}>
              Next: {relativeDay(next.startsAt, now)}, {formatTime(next.startsAt)}
            </span>
          )}
        </div>
      </div>
    </section>
  );
}


function SectionHead({ title, count, note }: { title: string; count: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h2 className="text-[11px] leading-[14px] font-semibold tracking-[0.6px] text-text-secondary">{title}</h2>
      <span className="rounded-full bg-coral-light px-[7px] py-0.5 text-[11px] leading-[14px] font-semibold text-action-dark">
        {count}
      </span>
      {note && <p className="w-full text-xs leading-4 text-text-tertiary @2xl:ml-auto @2xl:w-auto">{note}</p>}
    </div>
  );
}

function ToggleRow() {
  return (
    <div className="flex items-center justify-between gap-3">
      <ToggleButtonGroup
        aria-label="Bookings from"
        selectionMode="single"
        disallowEmptySelection
        selectedKeys={["fans"]}
        isDetached
        className="gap-1 rounded-xl border border-border-default bg-white p-1"
      >
        {[
          { id: "brands", label: "Brands" },
          { id: "fans", label: "Fans" },
        ].map((tab) => (
          <ToggleButton
            key={tab.id}
            id={tab.id}
            className="h-[34px] rounded-[9px] px-[18px] text-sm font-medium md:h-[34px] data-[selected=true]:font-semibold [--toggle-button-bg-hover:var(--color-coral-light)] [--toggle-button-bg-selected-hover:var(--color-action-dark)] [--toggle-button-bg-selected:var(--color-action-dark)] [--toggle-button-bg:transparent] [--toggle-button-fg-selected:var(--color-text-inverse)] [--toggle-button-fg:var(--color-text-secondary)]"
          >
            {tab.label}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <Button className={`text-[13px] leading-[17px] ${textLinkClass}`}>
        Past calls
        <CaretRight className="size-3" />
      </Button>
    </div>
  );
}

type RequestCardProps = {
  request: CallRequest;
  now: Moment;
  isSelected: boolean;
  isAccepting: boolean;
  onViewDetails: () => void;
  onDecline: () => void;
  onAccept: () => void;
};

function RequestCard({ request, now, isSelected, isAccepting, onViewDetails, onDecline, onAccept }: RequestCardProps) {
  return (
    <article
      aria-label={request.person.name}
      className={`@container flex flex-col gap-3.5 rounded-[14px] border p-4 sm:p-5 ${
        isSelected ? "border-action-dark shadow-[inset_0_0_0_1px_var(--color-action-dark)]" : "border-border-default"
      }`}
    >
      <div className="flex items-start gap-2">
        <PersonAvatar person={request.person} className="size-6 bg-coral-soft text-[13px] text-text-primary" />
        <div className="flex min-w-0 flex-1 flex-col gap-3 @md:flex-row @md:items-start @md:gap-3.5">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3 className="text-[15px] leading-5 font-semibold text-action-dark">{request.person.name}</h3>
              <span className="inline-flex h-[22px] items-center gap-1.5 rounded-full bg-white px-2.5 text-[11px] leading-[14px] font-medium text-text-primary">
                <ModeIcon mode={request.mode} className="size-3 shrink-0" />
                {modeAndDuration(request)}
              </span>
            </div>
            <p className="text-[13px] leading-[17px] text-text-secondary">
              {request.person.handle} · {request.history}
            </p>
          </div>
          <div className="flex items-center gap-2 @md:flex-col @md:items-end @md:gap-1.5">
            <span className="text-[15px] leading-5 font-semibold text-action-dark">{formatRupees(request.price)}</span>
            <RespondInChip request={request} now={now} />
          </div>
        </div>
      </div>

      <div className="flex flex-col items-start gap-2">
        <p className="flex items-center gap-1.5 text-[13px] leading-[17px] font-medium text-text-primary">
          <Calendar className="size-3.5 shrink-0" />
          {formatSlot(request)}
        </p>
        {request.otherRequestsForSlot > 0 && (
          <p className="flex items-start gap-1.5 rounded-md bg-white px-2 py-1 text-[11px] leading-[14px] font-medium text-text-primary">
            <Clock className="mt-px size-[11px] shrink-0" />
            {otherRequestsText(request.otherRequestsForSlot)} · the first one you accept gets the slot
          </p>
        )}
        <p className="text-[13px] leading-[19px] text-text-secondary">&quot;{request.message}&quot;</p>
      </div>

      <div className="flex flex-col gap-3 @md:flex-row @md:items-center @md:gap-2.5">
        <Button onPress={onViewDetails} className={`self-start text-[13px] leading-[17px] @md:self-auto ${textLinkClass}`}>
          View details
          <CaretRight className="size-3" />
        </Button>
        <div className="flex gap-2.5 @md:ml-auto">
          <Button isDisabled={isAccepting} onPress={onDecline} className={`flex-1 @md:flex-none ${smallButtonClass} ${outlineButtonVars}`}>
            Decline
          </Button>
          <Button
            isPending={isAccepting}
            onPress={onAccept}
            className={`flex-1 @md:flex-none ${smallButtonClass} h-[33px] md:h-[33px] ${darkButtonVars}`}
          >
            <Check className="size-3.5" />
            Accept
          </Button>
        </div>
      </div>
    </article>
  );
}

function MoreButton({ isExpanded, onPress }: { isExpanded: boolean; onPress: () => void }) {
  return (
    <Button
      aria-label="More"
      aria-expanded={isExpanded}
      onPress={onPress}
      className="size-[34px] min-w-0 shrink-0 rounded-lg p-0 text-base leading-none font-bold md:size-[34px] [--button-bg:transparent] [--button-bg-hover:var(--color-coral-light)] [--button-fg:var(--color-text-primary)]"
    >
      ⋯
    </Button>
  );
}

function UpcomingActions({ call, phase, now }: { call: UpcomingCall; phase: CallPhase; now: Moment }) {
  if (phase === "live") {
    return (
      <>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#ffebeb] px-2.5 text-xs leading-4 font-medium text-[#be2828]">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#d94848]" />
          Live
        </span>
        <Button className={`${smallButtonClass} h-[33px] md:h-[33px] [--button-bg:#d94848] [--button-bg-hover:#c23d3d] [--button-fg:var(--color-text-inverse)]`}>
          <ModeIcon mode={call.mode} className="size-3.5" />
          Join now
        </Button>
      </>
    );
  }
  if (phase === "joinable") {
    return (
      <>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#eafaf0] px-2.5 text-xs leading-4 font-medium text-[#2e9260]">
          <Clock className="size-3 shrink-0" />
          Starts in {timeUntil(call.startsAt, now)}
        </span>
        <Button className={`${smallButtonClass} h-[33px] md:h-[33px] ${darkButtonVars}`}>
          <ModeIcon mode={call.mode} className="size-3.5" />
          Join
        </Button>
      </>
    );
  }
  if (moment(call.startsAt).isSame(now, "day")) {
    return (
      <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-white px-2.5 text-xs leading-4 font-medium text-text-primary">
        <Clock className="size-3 shrink-0" />
        Starts in {timeUntil(call.startsAt, now)}
      </span>
    );
  }
  return <Button className={`${smallButtonClass} ${outlineButtonVars}`}>Details</Button>;
}

function UpcomingList({
  calls,
  clashes,
  now,
  isMoreOpen,
  onToggleMore,
  onConfirmTime,
}: {
  calls: UpcomingCall[];
  clashes: Clash[];
  now: Moment;
  isMoreOpen: boolean;
  onToggleMore: () => void;
  onConfirmTime: (call: UpcomingCall) => Promise<void>;
}) {
  return (
    <ul className="@container flex flex-col divide-y divide-border-default rounded-[14px] border border-border-default">
      {calls.map((call) => {
        const badge = dayBadge(call.startsAt, now);
        const isToday = badge.day === "TODAY";
        const clash = clashes.find((one) => one.id === call.id);
        return (
          <li key={call.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
            <span
              className={`flex h-[54px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[10px] ${
                isToday ? "bg-action-dark" : "bg-coral-light"
              }`}
            >
              <span className={`text-[10px] leading-[13px] font-semibold tracking-[0.5px] ${isToday ? "text-coral-soft" : "text-text-tertiary"}`}>
                {badge.day}
              </span>
              <span className={`text-lg leading-[23px] font-semibold ${isToday ? "text-white" : "text-action-dark"}`}>
                {badge.date}
              </span>
            </span>
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <PersonAvatar person={call.person} className="size-6 bg-coral-soft text-[13px] text-text-primary" />
              <div className="flex min-w-0 flex-col gap-1">
                <span className="text-sm leading-[18px] font-semibold text-action-dark">{call.person.name}</span>
                <span className="flex items-start gap-2 text-[13px] leading-[17px] text-text-secondary">
                  <ModeIcon mode={call.mode} className="mt-0.5 size-[13px] shrink-0 text-text-primary" />
                  {formatTimeRange(call.startsAt, callEnd(call))} · {modeAndDuration(call)} · {formatRupees(call.price)}
                </span>
              </div>
            </div>
            <div className="flex basis-full items-center justify-end gap-4 @xl:basis-auto">
              <UpcomingActions call={call} phase={callPhase(call, now)} now={now} />
              <MoreButton isExpanded={isMoreOpen} onPress={onToggleMore} />
            </div>
            {clash && <ClashNote clash={clash} />}
            {call.newTimeToConfirm && (
              <div className="flex basis-full flex-wrap items-center gap-3 rounded-[10px] bg-[#fff4e5] px-3 py-2.5 text-[13px] leading-[18px]">
                <p className="min-w-52 flex-1">
                  <strong className="font-semibold">New time to confirm.</strong> This call moved because of a clash.
                  Check that {firstNameOf(call.person)} agrees.
                </p>
                <Button onPress={() => void onConfirmTime(call)} className={`${smallButtonClass} ${outlineButtonVars}`}>
                  Mark as confirmed
                </Button>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}


function NextCallCard({ call, now }: { call: UpcomingCall; now: Moment }) {
  const phase = callPhase(call, now);
  const firstName = firstNameOf(call.person);
  const buttonClass = "h-[33px] w-full rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[33px]";

  return (
    <section aria-label="Next call" className="flex flex-col gap-3.5 rounded-[14px] bg-action-dark p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-white/15 px-2.5 py-1 text-[11px] leading-[14px] font-medium text-coral-soft">
          {phase === "live" ? "Live now" : "Next call"}
        </span>
        <span className="text-xs leading-4 font-medium text-coral-soft">
          {phase === "live" ? `Started ${timeSince(call.startsAt, now)} ago` : `in ${timeUntil(call.startsAt, now)}`}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <PersonAvatar person={call.person} className="size-10 bg-white/15 text-[15px] text-white" />
        <div className="flex min-w-0 flex-col gap-[3px]">
          <span className="text-[15px] leading-5 font-semibold text-white">{call.person.name}</span>
          <span className="text-xs leading-4 text-coral-soft">
            {relativeDay(call.startsAt, now)} · {formatTime(call.startsAt)} · {modeAndDuration(call)}
          </span>
        </div>
      </div>
      {phase === "scheduled" && (
        <Button isDisabled className={`${buttonClass} disabled:opacity-100 [--button-bg:rgb(255_255_255/0.15)] [--button-fg:var(--color-coral-soft)]`}>
          Opens at {formatTime(moment(call.startsAt).subtract(JOIN_WINDOW_MIN, "minutes"))}
        </Button>
      )}
      {phase === "joinable" && (
        <Button className={`${buttonClass} [--button-bg:var(--color-surface-raised)] [--button-bg-hover:var(--color-coral-light)] [--button-fg:var(--color-action-dark)]`}>
          Join call
        </Button>
      )}
      {phase === "live" && (
        <Button className={`${buttonClass} [--button-bg:#d94848] [--button-bg-hover:#c23d3d] [--button-fg:var(--color-text-inverse)]`}>
          Join now
        </Button>
      )}
      <p className="text-[11px] leading-[14px] text-coral-soft">
        {phase === "scheduled" && `You can join ${JOIN_WINDOW_MIN} minutes before the call.`}
        {phase === "joinable" && `Check your camera and mic in the lobby before ${firstName} joins.`}
        {phase === "live" && `${firstName} is waiting for you.`}
      </p>
    </section>
  );
}

type CallsDashboardProps = {
  overview: BookingsOverview;
  onOverviewChange: (overview: BookingsOverview) => void;
  onReload: () => Promise<void>;
};

export function CallsDashboard({ overview, onOverviewChange, onReload }: CallsDashboardProps) {
  const now = useNow(TICK_MS);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  const [isUndoing, setIsUndoing] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [details, setDetails] = useState<{ request: CallRequest; isOpen: boolean } | null>(null);
  const [declining, setDeclining] = useState<{ request: CallRequest; isOpen: boolean; openedAt: number } | null>(null);
  const [declined, setDeclined] = useState<CallRequest | null>(null);
  const [isCancelAllShown, setIsCancelAllShown] = useState(false);

  const upcoming = overview.upcoming.filter((call) => callPhase(call, now) !== "ended");
  const nextCall = upcoming[0];
  const { data: events, setData: setEvents, error: eventsError, reload: reloadEvents } = useLoad(getEvents);

  // A change to a call can move an event, and the other way round, so load the other one again.
  function showBookings(next: BookingsOverview) {
    onOverviewChange(next);
    void reloadEvents();
  }

  function showEvents(next: EventsOverview) {
    setEvents(next);
    void onReload();
  }

  // When the time to answer a clash is over, load the new times.
  useEffect(() => {
    const deadlines = (events?.clashes ?? []).flatMap((clash) => (clash.movesAt ? [Date.parse(clash.movesAt)] : []));
    if (deadlines.length === 0) return;
    const wait = Math.max(0, Math.min(...deadlines) - Date.now()) + 1000;
    const timer = setTimeout(() => {
      void reloadEvents();
      void onReload();
    }, wait);
    return () => clearTimeout(timer);
  }, [events, reloadEvents, onReload]);

  async function handleAccept(request: CallRequest) {
    setAcceptingId(request.id);
    try {
      showBookings(await acceptRequest(request.id));
      setDetails((current) => (current?.request.id === request.id ? { ...current, isOpen: false } : current));
    } catch {
      void onReload(); // the request may have expired, so show the latest list
    }
    setAcceptingId(null);
  }

  function openDecline(request: CallRequest) {
    setDetails((current) => (current ? { ...current, isOpen: false } : current));
    setDeclining((current) => ({ request, isOpen: true, openedAt: (current?.openedAt ?? 0) + 1 }));
  }

  async function handleUndo(request: CallRequest) {
    setIsUndoing(true);
    try {
      showBookings(await undoDecline(request.id));
    } catch {
      void onReload();
    }
    setIsUndoing(false);
    setDeclined(null);
  }

  async function handleConfirmTime(call: UpcomingCall) {
    try {
      showBookings(await confirmTime(call.id));
    } catch {
      void onReload(); // the call may be gone, so show the latest list
    }
  }

  async function handleCancelAll() {
    setIsCancelling(true);
    try {
      showBookings(await cancelAllUpcoming());
      setIsCancelAllShown(false);
    } catch {
      // Nothing was cancelled. The button stays, so the creator can try again.
    }
    setIsCancelling(false);
  }

  return (
    <div className="@container flex flex-col gap-8 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
      <PageHeader onReset={showBookings} />

      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex min-w-0 flex-col gap-5">
          <ToggleRow />

          <section aria-label="Needs your response" className="flex flex-col gap-3">
            <SectionHead
              title="NEEDS YOUR RESPONSE"
              count={overview.requests.length}
              note="Unanswered requests expire after 48h, or 2h before the call"
            />
            {overview.requests.map((request) => (
              <RequestCard
                key={request.id}
                request={request}
                now={now}
                isSelected={details?.isOpen === true && details.request.id === request.id}
                isAccepting={acceptingId === request.id}
                onViewDetails={() => setDetails({ request, isOpen: true })}
                onDecline={() => openDecline(request)}
                onAccept={() => void handleAccept(request)}
              />
            ))}
          </section>

          <section aria-label="Upcoming" aria-busy={isCancelling} className="flex flex-col gap-3">
            <SectionHead title="UPCOMING" count={upcoming.length} />
            {upcoming.length > 0 && (
              <UpcomingList
                calls={upcoming}
                clashes={events?.clashes ?? []}
                now={now}
                isMoreOpen={isCancelAllShown}
                onToggleMore={() => setIsCancelAllShown((shown) => !shown)}
                onConfirmTime={handleConfirmTime}
              />
            )}
          </section>
          {upcoming.length > 0 && (
            <div className="flex justify-center">
              <Button
                isPending={isCancelling}
                onPress={() => void handleCancelAll()}
                className="h-[49px] w-[200px] rounded-xl border border-border-default text-[13px] font-medium shadow-[0_8px_24px_rgb(0_0_0/0.16)] md:h-[49px] [--button-bg:#e5484d] [--button-bg-hover:#dc3e43] [--button-fg:white]"
              >
                Cancel all upcoming calls
              </Button>
            </div>
          )}

          <EventsSection
            overview={events}
            error={eventsError}
            now={now}
            onChanged={showEvents}
            onRetry={() => void reloadEvents()}
          />
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCards overview={overview} upcoming={upcoming} now={now} />
          {nextCall && <NextCallCard call={nextCall} now={now} />}
        </div>
      </div>

      {details && (
        <RequestDetailsPanel
          request={details.request}
          now={now}
          isOpen={details.isOpen}
          onOpenChange={(isOpen) => setDetails({ ...details, isOpen })}
          isAccepting={acceptingId === details.request.id}
          onAccept={() => void handleAccept(details.request)}
          onDecline={() => openDecline(details.request)}
        />
      )}

      {declining && (
        <DeclineRequestModal
          key={declining.openedAt}
          request={declining.request}
          isOpen={declining.isOpen}
          onOpenChange={(isOpen) => setDeclining({ ...declining, isOpen })}
          onDeclined={(next) => {
            showBookings(next);
            setDeclining({ ...declining, isOpen: false });
            setDeclined(declining.request);
          }}
          onFailed={() => {
            setDeclining({ ...declining, isOpen: false });
            void onReload();
          }}
        />
      )}

      {declined && (
        <StatusToast
          message={`Request declined · ${firstNameOf(declined.person)} is refunded ${formatRupees(declined.price)}`}
          onClose={() => setDeclined(null)}
          actionLabel="Undo"
          onAction={() => void handleUndo(declined)}
          isActionPending={isUndoing}
          colorClass="bg-[#1a9e58]"
        />
      )}
    </div>
  );
}
