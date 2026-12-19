"use client";

import { useState } from "react";
import moment, { type Moment } from "moment";
import { PmButton, PmLinkButton, PmSkeleton, PmToggleButton, PmToggleButtonGroup } from "@/components/ui";
import {
  ArrowUpRight,
  Bell,
  Broadcast,
  Calendar,
  CaretRight,
  Check,
  Clock,
  Handshake,
  LinkSimple,
  Phone,
  Sparkle,
  TrendUp,
  VideoCamera,
  Wallet,
} from "@/components/icons";
import { useFetch } from "@/hooks/useFetch";
import { useMe } from "@/hooks/useMe";
import { useNow } from "@/hooks/useNow";
import { BOOKING_LINK_DOMAIN } from "@/constants/bookings";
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
import { ROUTES } from "@/lib/routes";
import { acceptRequest, cancelAllUpcoming, getBookingsOverview, undoDecline } from "@/api/bookingsApi";
import type { BookingsOverview, CallMode, CallRequest, UpcomingCall } from "@purplemerit/shared";
import { PersonAvatar, RespondInChip, firstNameOf, otherRequestsText } from "./CallParts";
import { StatusToast } from "@/components/shared/StatusToast";
import { DeclineRequestModal } from "./DeclineRequestModal";
import { RequestDetailsPanel } from "./RequestDetailsPanel";

/** Countdowns ("Starts in 8 min") and call phases move on their own. */
const TICK_MS = 15_000;
/** Figma's booking link username before the profile is known ("creator.link/aisha"). */
const FIGMA_USERNAME = "aisha";

const darkButtonVars =
  "[--button-bg:var(--color-action-dark)] [--button-bg-hover:var(--color-action-dark-hover)] [--button-fg:var(--color-text-inverse)]";
const outlineButtonVars =
  "border border-border-default [--button-bg:var(--color-surface-raised)] [--button-bg-hover:var(--color-surface-muted)] [--button-fg:var(--color-action-dark)]";
/** 13px buttons on cards and rows (Decline, Accept, Details, Join): 35 tall, radius 10. */
const smallButtonClass = "h-[35px] gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[35px]";
/** Text-only "View details ›", "Past calls ›", "View all ›". */
const textLinkClass =
  "h-auto min-w-0 gap-1 rounded-md px-0 font-medium text-text-primary md:h-auto [--button-bg:transparent] [--button-bg-hover:transparent] hover:underline";

function ModeIcon({ mode, className }: { mode: CallMode; className: string }) {
  const Icon = mode === "video" ? VideoCamera : Phone;
  return <Icon className={className} />;
}

/** "Video · 30 min" */
function modeAndDuration(call: Pick<UpcomingCall, "mode" | "durationMin">): string {
  return `${modeLabel(call.mode)} · ${call.durationMin} min`;
}

/** "Zomato and Lenskart" / "A, B and C" */
function joinNames(names: string[]): string {
  return names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, "0");
}

/* ---------------------------------------------------------------- Header + stats */

/** Header: "Bookings" + subtitle, "Manage availability & Pricing" and (C23 / C36) "Schedule a brand call". */
function PageHeader() {
  return (
    <header className="flex flex-col gap-4 @3xl:flex-row @3xl:items-center @3xl:gap-3">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <h1 className="text-2xl leading-[31px] font-semibold text-action-dark">Bookings</h1>
        <p className="text-sm leading-[18px] text-text-secondary">
          Manage 1:1 call requests from fans and brands, and your upcoming calls.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <PmLinkButton
          href={ROUTES.availability}
          className={`h-[42px] gap-2 rounded-[10px] px-[18px] text-sm font-semibold md:h-[42px] ${outlineButtonVars}`}
        >
          <Calendar className="size-4" />
          Manage availability &amp; Pricing
        </PmLinkButton>
        {/* Brands side isn't designed: visible, does nothing. */}
        <PmButton className={`h-10 gap-2 rounded-[10px] px-[18px] text-sm font-semibold md:h-10 ${darkButtonVars}`}>
          <Handshake className="size-4" />
          Schedule a brand call
        </PmButton>
      </div>
    </header>
  );
}

/**
 * C1 / C32 stats cards (Figma's "Colours/Neutrals" palette, not the app tokens), in Figma's order.
 * 255 wide, 24 apart (1092 of the 1100 row), 134 tall; a 1px #ededed line 24 below.
 */
function StatsRow({ stats }: { stats: BookingsOverview["stats"] }) {
  const cards = [
    { label: "Total live streams", value: stats.totalLiveStreams, change: stats.weeklyChange.live },
    { label: "Total video calls", value: stats.totalVideoCalls, change: stats.weeklyChange.video },
    { label: "Total audio calls", value: stats.totalAudioCalls, change: stats.weeklyChange.audio },
    { label: "Total bookings", value: stats.totalBookings, change: stats.weeklyChange.bookings },
  ];
  return (
    <section aria-label="Totals" className="flex flex-col border-b border-[#ededed] pb-[23px]">
      <div className="grid grid-cols-1 gap-6 @lg:grid-cols-2 @4xl:grid-cols-[repeat(4,minmax(0,255px))]">
        {cards.map((card) => (
          <div
            key={card.label}
            className="flex min-w-0 flex-col gap-5 rounded-[7px] border border-[#ededed] bg-white px-2.5 pt-2.5 pb-4"
          >
            <div className="flex h-16 items-start gap-[5px] rounded-[4px] bg-[#f5f5f5] p-1.5">
              {/* Figma draws both icons white: Broadcast on the violet tile, TrendUp on white (kept green here so it shows). */}
              <span className="flex size-[19px] shrink-0 items-center justify-center rounded-[4px] bg-[#e5deeb] text-white">
                <Broadcast className="size-[15px]" />
              </span>
              <div className="flex min-w-0 flex-col gap-[3px]">
                <span className="text-[15px] leading-[21px] text-[#757575]">{card.label}</span>
                <span className="text-lg leading-5 font-semibold text-black">{card.value.toLocaleString("en-IN")}</span>
              </div>
            </div>
            <div className="flex items-center gap-1 px-px">
              <span className="flex size-[21px] shrink-0 items-center justify-center text-[#339933]">
                <TrendUp className="size-[17px]" />
              </span>
              <span className="text-base leading-[22px] text-[#929292]">
                <span className="font-medium text-[#339933]">+{card.change}</span> from last week
              </span>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

/** C23 / C32 summary cards: Needs your response, Upcoming this week, Earned from calls. */
function SummaryCards({ overview, upcoming, now }: { overview: BookingsOverview; upcoming: UpcomingCall[]; now: Moment }) {
  const fromFans = overview.requests.filter((request) => request.booker === "fan").length;
  const fromBrands = overview.requests.length - fromFans;
  const weekEnd = now.clone().add(7, "days");
  const thisWeek = upcoming.filter((call) => moment(call.startsAt).isBefore(weekEnd)).length;
  const next = upcoming[0];
  const cardClass = "flex min-w-0 flex-col gap-2 rounded-[14px] border border-border-default";
  const labelClass = "flex items-start gap-2 text-[13px] leading-[17px] font-medium text-text-secondary";
  const valueClass = "text-2xl leading-[31px] font-semibold text-action-dark";
  const noteClass = "text-xs leading-4 text-[#8a8a96]";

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
      <div className={`p-5 ${cardClass}`}>
        <span className={labelClass}>
          <Wallet className="mt-px size-4 shrink-0 text-text-primary" />
          Earned from calls · {now.format("MMM")}
        </span>
        <span className={valueClass}>{formatRupees(overview.stats.earnedThisMonth)}</span>
        <span className={noteClass}>
          +{overview.stats.earnedChangePct}% vs {now.clone().subtract(1, "month").format("MMMM")}
        </span>
      </div>
    </section>
  );
}

/* ---------------------------------------------------------------- Left column */

/** "NEEDS YOUR RESPONSE 2" / "UPCOMING 3" with an optional note on the right. */
function SectionHead({ title, count, note }: { title: string; count: number; note?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <h2 className="text-[11px] leading-[14px] font-semibold tracking-[0.6px] text-text-secondary">{title}</h2>
      <span className="rounded-full bg-[#f5f6f9] px-[7px] py-0.5 text-[11px] leading-[14px] font-semibold text-action-dark">
        {count}
      </span>
      {note && <p className="w-full text-xs leading-4 text-[#8a8a96] @2xl:ml-auto @2xl:w-auto">{note}</p>}
    </div>
  );
}

/** Brands | Fans toggle (Fans only: Brands is shown but does nothing) and "Past calls ›" (no design: inactive). */
function ToggleRow() {
  return (
    <div className="flex items-center justify-between gap-3">
      <PmToggleButtonGroup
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
          <PmToggleButton
            key={tab.id}
            id={tab.id}
            className="h-[34px] rounded-[9px] px-[18px] text-sm font-medium md:h-[34px] data-[selected=true]:font-semibold [--toggle-button-bg-hover:#f5f6f9] [--toggle-button-bg-selected-hover:var(--color-action-dark)] [--toggle-button-bg-selected:var(--color-action-dark)] [--toggle-button-bg:transparent] [--toggle-button-fg-selected:var(--color-text-inverse)] [--toggle-button-fg:var(--color-text-secondary)]"
          >
            {tab.label}
          </PmToggleButton>
        ))}
      </PmToggleButtonGroup>
      <PmButton className={`text-[13px] leading-[17px] ${textLinkClass}`}>
        Past calls
        <CaretRight className="size-3" />
      </PmButton>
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

/** Request card (C1 / C23 / C36): who, price + "Respond in", slot, conflict line, quote, actions. */
function RequestCard({ request, now, isSelected, isAccepting, onViewDetails, onDecline, onAccept }: RequestCardProps) {
  return (
    <article
      aria-label={request.person.name}
      className={`@container flex flex-col gap-3.5 rounded-[14px] border p-4 sm:p-5 ${
        isSelected ? "border-action-dark shadow-[inset_0_0_0_1px_var(--color-action-dark)]" : "border-border-default"
      }`}
    >
      <div className="flex items-start gap-2">
        <PersonAvatar person={request.person} className="size-6 bg-[#f5f6f9] text-[13px] text-text-primary" />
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
        <PmButton onPress={onViewDetails} className={`self-start text-[13px] leading-[17px] @md:self-auto ${textLinkClass}`}>
          View details
          <CaretRight className="size-3" />
        </PmButton>
        <div className="flex gap-2.5 @md:ml-auto">
          <PmButton isDisabled={isAccepting} onPress={onDecline} className={`flex-1 @md:flex-none ${smallButtonClass} ${outlineButtonVars}`}>
            Decline
          </PmButton>
          <PmButton
            isPending={isAccepting}
            onPress={onAccept}
            className={`flex-1 @md:flex-none ${smallButtonClass} h-[33px] md:h-[33px] ${darkButtonVars}`}
          >
            <Check className="size-3.5" />
            Accept
          </PmButton>
        </div>
      </div>
    </article>
  );
}

/** "⋯" on an upcoming call (C1 "Button / More" → C49): shows or hides "Cancel all upcoming calls" under the list. */
function MoreButton({ isExpanded, onPress }: { isExpanded: boolean; onPress: () => void }) {
  return (
    <PmButton
      aria-label="More"
      aria-expanded={isExpanded}
      onPress={onPress}
      className="size-[34px] min-w-0 shrink-0 rounded-lg p-0 text-base leading-none font-bold md:size-[34px] [--button-bg:transparent] [--button-bg-hover:#f5f6f9] [--button-fg:var(--color-text-primary)]"
    >
      ⋯
    </PmButton>
  );
}

/** Right side of an upcoming row by phase: C1 "Starts in" / Details, C48 "Starts in 8 min" + Join, C50 "Live" + Join now. */
function UpcomingActions({ call, phase, now }: { call: UpcomingCall; phase: CallPhase; now: Moment }) {
  // No lobby screen in Figma: Join / Join now are shown but do nothing.
  if (phase === "live") {
    return (
      <>
        <span className="inline-flex h-7 items-center gap-1.5 rounded-full bg-[#ffebeb] px-2.5 text-xs leading-4 font-medium text-[#be2828]">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-[#d94848]" />
          Live
        </span>
        <PmButton className={`${smallButtonClass} h-[33px] md:h-[33px] [--button-bg:#d94848] [--button-bg-hover:#c23d3d] [--button-fg:var(--color-text-inverse)]`}>
          <ModeIcon mode={call.mode} className="size-3.5" />
          Join now
        </PmButton>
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
        <PmButton className={`${smallButtonClass} h-[33px] md:h-[33px] ${darkButtonVars}`}>
          <ModeIcon mode={call.mode} className="size-3.5" />
          Join
        </PmButton>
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
  // No call details screen in Figma: inactive.
  return <PmButton className={`${smallButtonClass} ${outlineButtonVars}`}>Details</PmButton>;
}

/** Upcoming list: day badge, who, "4:00 – 4:30 PM · Video · 30 min · ₹1,500", and the phase actions + "⋯". */
function UpcomingList({
  calls,
  now,
  isMoreOpen,
  onToggleMore,
}: {
  calls: UpcomingCall[];
  now: Moment;
  isMoreOpen: boolean;
  onToggleMore: () => void;
}) {
  return (
    <ul className="@container flex flex-col divide-y divide-border-default rounded-[14px] border border-border-default">
      {calls.map((call) => {
        const badge = dayBadge(call.startsAt, now);
        const isToday = badge.day === "TODAY";
        return (
          <li key={call.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-4 sm:px-5">
            <span
              className={`flex h-[54px] w-14 shrink-0 flex-col items-center justify-center gap-0.5 rounded-[10px] ${
                isToday ? "bg-action-dark" : "bg-[#f5f6f9]"
              }`}
            >
              <span className={`text-[10px] leading-[13px] font-semibold tracking-[0.5px] ${isToday ? "text-[#c8c7d0]" : "text-[#8a8a96]"}`}>
                {badge.day}
              </span>
              <span className={`text-lg leading-[23px] font-semibold ${isToday ? "text-white" : "text-action-dark"}`}>
                {badge.date}
              </span>
            </span>
            <div className="flex min-w-0 flex-1 items-start gap-2">
              <PersonAvatar person={call.person} className="size-6 bg-[#f5f6f9] text-[13px] text-text-primary" />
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
          </li>
        );
      })}
    </ul>
  );
}

/* ---------------------------------------------------------------- Right column */

/** Dark Next call card: C1 (opens at), C48 (join window, "Join call"), C50 (live, "Join now"). */
function NextCallCard({ call, now }: { call: UpcomingCall; now: Moment }) {
  const phase = callPhase(call, now);
  const firstName = firstNameOf(call.person);
  const buttonClass = "h-[33px] w-full rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[33px]";

  return (
    <section aria-label="Next call" className="flex flex-col gap-3.5 rounded-[14px] bg-action-dark p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-[#2e2d34] px-2.5 py-1 text-[11px] leading-[14px] font-medium text-[#c8c7d0]">
          {phase === "live" ? "Live now" : "Next call"}
        </span>
        <span className="text-xs leading-4 font-medium text-[#c8c7d0]">
          {phase === "live" ? `Started ${timeSince(call.startsAt, now)} ago` : `in ${timeUntil(call.startsAt, now)}`}
        </span>
      </div>
      <div className="flex items-center gap-3">
        <PersonAvatar person={call.person} className="size-10 bg-[#2e2d34] text-[15px] text-white" />
        <div className="flex min-w-0 flex-col gap-[3px]">
          <span className="text-[15px] leading-5 font-semibold text-white">{call.person.name}</span>
          <span className="text-xs leading-4 text-[#c8c7d0]">
            {relativeDay(call.startsAt, now)} · {formatTime(call.startsAt)} · {modeAndDuration(call)}
          </span>
        </div>
      </div>
      {/* Join call / Join now: no lobby screen in Figma, so they do nothing. */}
      {phase === "scheduled" && (
        <PmButton isDisabled className={`${buttonClass} disabled:opacity-100 [--button-bg:#2e2d34] [--button-fg:#c8c7d0]`}>
          Opens at {formatTime(moment(call.startsAt).subtract(JOIN_WINDOW_MIN, "minutes"))}
        </PmButton>
      )}
      {phase === "joinable" && (
        <PmButton className={`${buttonClass} [--button-bg:var(--color-surface-raised)] [--button-bg-hover:#f5f6f9] [--button-fg:var(--color-action-dark)]`}>
          Join call
        </PmButton>
      )}
      {phase === "live" && (
        <PmButton className={`${buttonClass} [--button-bg:#d94848] [--button-bg-hover:#c23d3d] [--button-fg:var(--color-text-inverse)]`}>
          Join now
        </PmButton>
      )}
      <p className="text-[11px] leading-[14px] text-[#8a8a96]">
        {phase === "scheduled" && `You can join ${JOIN_WINDOW_MIN} minutes before the call.`}
        {phase === "joinable" && `Check your camera and mic in the lobby before ${firstName} joins.`}
        {phase === "live" && `${firstName} is waiting for you.`}
      </p>
    </section>
  );
}

/** "Your AI agent spoke with 2 brands — Zomato and Lenskart" + "View all ›" (Brands side: inactive). */
function AiBanner({ brands }: { brands: string[] }) {
  return (
    <section className="flex items-center gap-3 rounded-xl border border-border-default px-4 py-3">
      <Sparkle className="size-4 shrink-0 text-text-primary" />
      <p className="min-w-0 flex-1 text-[13px] leading-[17px] font-medium text-action-dark">
        Your AI agent spoke with {brands.length} {brands.length === 1 ? "brand" : "brands"} — {joinNames(brands)}
      </p>
      <PmButton className={`shrink-0 text-[13px] leading-[17px] font-semibold text-action-dark ${textLinkClass}`}>
        View all
        <CaretRight className="size-3" />
      </PmButton>
    </section>
  );
}

/** C36 "Your booking link" card with the signed-in creator's username. Copy works; Preview has no design. */
function BookingLinkCard() {
  const me = useMe();
  const username = me ? (me.profile?.username ?? FIGMA_USERNAME) : null;
  const link = username ? `${BOOKING_LINK_DOMAIN}/${username}` : null;

  return (
    <section className="flex flex-col gap-3 rounded-[14px] border border-border-default p-5">
      <h2 className="text-sm leading-[18px] font-semibold text-action-dark">Your booking link</h2>
      <p className="text-xs leading-[17px] text-text-secondary">
        One link for everyone — bio, stories, emails, media kit. Fans and brands book from the same hours and tell us
        who they are when booking.
      </p>
      <div className="flex items-center gap-2 rounded-[10px] bg-[#f5f6f9] py-1.5 pr-1.5 pl-3">
        <LinkSimple className="size-3.5 shrink-0 text-text-primary" />
        {link ? (
          <span className="min-w-0 flex-1 truncate text-[13px] leading-[17px] font-medium text-action-dark">{link}</span>
        ) : (
          <PmSkeleton className="h-4 flex-1 rounded-md" />
        )}
        <PmButton
          isDisabled={!link}
          // No "Copied" state in Figma; a blocked clipboard (insecure context) is ignored.
          onPress={() => link && navigator.clipboard.writeText(`https://${link}`).catch(() => {})}
          className={`shrink-0 ${smallButtonClass} ${outlineButtonVars}`}
        >
          Copy
        </PmButton>
      </div>
      <PmButton className={`self-start text-xs leading-4 ${textLinkClass}`}>
        <ArrowUpRight className="size-3" />
        Preview booking page
      </PmButton>
    </section>
  );
}

/* ---------------------------------------------------------------- Page */

type CallsDashboardProps = {
  overview: BookingsOverview;
  /** Every mutation returns the updated overview. */
  onOverviewChange: (overview: BookingsOverview) => void;
};

/**
 * C1 — Calls: Landing (Fans), with its states and overlays: C48 join window, C50 live call,
 * C49 "⋯" menu, C23 side panel, C36 decline modal, C32 after-decline toast. One page with
 * everything those frames show (header buttons, stats, Brands | Fans, summary cards, booking link).
 * Below a ~900px content width the right column stacks under the left.
 */
export function CallsDashboard({ overview, onOverviewChange }: CallsDashboardProps) {
  const now = useNow(TICK_MS);
  const accept = useFetch(acceptRequest);
  const undo = useFetch(undoDecline);
  const cancelAll = useFetch(cancelAllUpcoming);
  const reload = useFetch(getBookingsOverview);
  const [acceptingId, setAcceptingId] = useState<string | null>(null);
  // Panel / modal keep their request while closing, so the exit animation has content.
  const [details, setDetails] = useState<{ request: CallRequest; isOpen: boolean } | null>(null);
  // `openedAt` counts opens and remounts the modal each time, so the form starts fresh (even for an undone request).
  const [declining, setDeclining] = useState<{ request: CallRequest; isOpen: boolean; openedAt: number } | null>(null);
  const [declined, setDeclined] = useState<CallRequest | null>(null);
  const [isCancelAllShown, setIsCancelAllShown] = useState(false);

  const upcoming = overview.upcoming.filter((call) => callPhase(call, now) !== "ended");
  const nextCall = upcoming[0];

  /**
   * After a refused action (the request expired, was already answered, or the demo was refreshed) the
   * page reloads the list, so the stale card goes away. Figma has no error message for these.
   */
  async function reloadOverview() {
    const result = await reload.execute();
    if (result.ok) onOverviewChange(result.data);
  }

  /** Accept has no follow-up screen in Figma: the request simply moves to Upcoming. */
  async function handleAccept(request: CallRequest) {
    setAcceptingId(request.id);
    const result = await accept.execute(request.id);
    setAcceptingId(null);
    if (!result.ok) {
      await reloadOverview();
      return;
    }
    onOverviewChange(result.data);
    setDetails((current) => (current?.request.id === request.id ? { ...current, isOpen: false } : current));
  }

  function openDecline(request: CallRequest) {
    setDetails((current) => (current ? { ...current, isOpen: false } : current));
    setDeclining((current) => ({ request, isOpen: true, openedAt: (current?.openedAt ?? 0) + 1 }));
  }

  async function handleUndo(request: CallRequest) {
    const result = await undo.execute(request.id);
    setDeclined(null);
    if (!result.ok) {
      await reloadOverview();
      return;
    }
    onOverviewChange(result.data);
  }

  /** C49 has no confirmation step in Figma: the menu item cancels straight away. */
  async function handleCancelAll() {
    const result = await cancelAll.execute();
    if (!result.ok) return;
    onOverviewChange(result.data);
    setIsCancelAllShown(false);
  }

  return (
    <div className="@container flex flex-col gap-8 px-4 pt-6 pb-10 sm:px-6 lg:px-10 lg:pt-8 lg:pb-12">
      <PageHeader />
      <StatsRow stats={overview.stats} />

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

          <section aria-label="Upcoming" aria-busy={cancelAll.loading} className="flex flex-col gap-3">
            <SectionHead title="UPCOMING" count={upcoming.length} />
            {upcoming.length > 0 && (
              <UpcomingList
                calls={upcoming}
                now={now}
                isMoreOpen={isCancelAllShown}
                onToggleMore={() => setIsCancelAllShown((shown) => !shown)}
              />
            )}
          </section>
          {/* C49: universal "Cancel all upcoming calls" (UX note: one button for all calls), centred under the list. */}
          {upcoming.length > 0 && (
            <div className="flex justify-center">
              <PmButton
                isPending={cancelAll.loading}
                onPress={() => void handleCancelAll()}
                className="h-[49px] w-[200px] rounded-xl border border-border-default text-[13px] font-medium shadow-[0_8px_24px_rgb(0_0_0/0.16)] md:h-[49px] [--button-bg:#e5484d] [--button-bg-hover:#dc3e43] [--button-fg:white]"
              >
                Cancel all upcoming calls
              </PmButton>
            </div>
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <SummaryCards overview={overview} upcoming={upcoming} now={now} />
          {nextCall && <NextCallCard call={nextCall} now={now} />}
          {overview.aiAgentBrands.length > 0 && <AiBanner brands={overview.aiAgentBrands} />}
          <BookingLinkCard />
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
            onOverviewChange(next);
            setDeclining({ ...declining, isOpen: false });
            setDeclined(declining.request);
          }}
          onFailed={() => {
            setDeclining({ ...declining, isOpen: false });
            void reloadOverview();
          }}
        />
      )}

      {declined && (
        <StatusToast
          message={`Request declined · ${firstNameOf(declined.person)} is refunded ${formatRupees(declined.price)}`}
          onClose={() => setDeclined(null)}
          actionLabel="Undo"
          onAction={() => void handleUndo(declined)}
          isActionPending={undo.loading}
          colorClass="bg-[#1a9e58]"
        />
      )}
    </div>
  );
}
