"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import moment from "moment";
import {
  PmButton,
  PmLabel,
  PmLinkButton,
  PmListBox,
  PmModal,
  PmSelect,
  PmSkeleton,
  PmTabs,
} from "@/components/ui";
import {
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  Check,
  ChevronDown,
  CurrencyCircleDollar,
  Globe,
} from "@/components/icons";
import {
  getAvailability,
  getBookingsOverview,
  saveAvailability,
} from "@/api/bookingsApi";
import { BOOKING_LINK_DOMAIN } from "@/constants/bookings";
import { StatusToast } from "@/components/shared/StatusToast";
import { useFetch } from "@/hooks/useFetch";
import { useMe } from "@/hooks/useMe";
import { ROUTES } from "@/lib/routes";
import {
  RECOMMENDED_RULES,
  RULE_OPTIONS,
  type Availability,
  type BookingRules,
  type UnavailableDays,
} from "@purplemerit/shared";
import { UnavailableDaysModal } from "./UnavailableDaysModal";
import { WeeklyHours } from "./WeeklyHours";

/** Figma shows only the chosen values (15 min, 24 hours, 30 days ahead); the other options are ours. */
const RULES: {
  key: keyof BookingRules;
  label: string;
  options: { value: number; label: string }[];
}[] = [
  {
    key: "breakMin",
    label: "Break between calls",
    options: RULE_OPTIONS.breakMin.map((minutes) => ({
      value: minutes,
      label: `${minutes} min`,
    })),
  },
  {
    key: "noticeHours",
    label: "Notice before a booking",
    options: RULE_OPTIONS.noticeHours.map((hours) => ({
      value: hours,
      label: `${hours} hours`,
    })),
  },
  {
    key: "bookAheadDays",
    label: "Book up to",
    options: RULE_OPTIONS.bookAheadDays.map((days) => ({
      value: days,
      label: `${days} days ahead`,
    })),
  },
];

const cardClass =
  "flex flex-col rounded-[14px] border border-border-default p-5";
const cardTitleClass = "text-[15px] leading-5 font-semibold text-[#18171d]";
const cardTextClass = "text-xs leading-4 text-text-secondary";
/* Button fills (radius, size and text colour are set where used, so no two classes set the same property). */
const darkFillClass =
  "font-semibold [--button-bg-hover:var(--color-action-dark-hover)] [--button-bg-pressed:var(--color-action-dark-hover)] [--button-bg:#18171d] [--button-fg:white] disabled:opacity-100 disabled:[--button-bg:#eceae7] disabled:[--button-fg:#a09fa8]";
/** C40 "Saving…": Text/Primary fill. */
const savingFillClass =
  "font-semibold [--button-bg:var(--color-text-primary)] [--button-fg:white] disabled:opacity-100";
const outlineFillClass =
  "border border-border-default font-semibold [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)] [--button-bg:white]";
const modalBackdropClass = "bg-[#18171d]/45";

/** Unavailable days tile: { month: "OCT", days: "15–18" } (a range across months: "OCT–NOV", "30–2"). */
function dateTile({ from, to }: UnavailableDays): {
  month: string;
  days: string;
} {
  const start = moment(from);
  const end = moment(to);
  if (start.isSame(end, "day"))
    return {
      month: start.format("MMM").toUpperCase(),
      days: start.format("D"),
    };
  const month = start.isSame(end, "month")
    ? start.format("MMM")
    : `${start.format("MMM")}–${end.format("MMM")}`;
  return {
    month: month.toUpperCase(),
    days: `${start.format("D")}–${end.format("D")}`,
  };
}

type Dialog = "leave" | "switch-tab" | "add-days" | null;

/**
 * C5 — Availability & pricing · Availability tab, with its states: C25 / C26 / C26b (WeeklyHours),
 * C27 (UnavailableDaysModal), C40 "Saving…", C40b toast, C41 unsaved changes on leaving, C42 on Pricing.
 * Edits stay in a draft until "Save availability"; the draft differs from the saved copy = unsaved changes.
 * Header: C27 / C41 / C42's fuller one ("Availability & pricing" + tabs) on every state.
 */
export function AvailabilitySettings() {
  const router = useRouter();
  const me = useMe();
  const { data: loaded, execute: loadAvailability } = useFetch(getAvailability);
  const save = useFetch(saveAvailability);
  const { data: overview, execute: loadOverview } =
    useFetch(getBookingsOverview);
  // The last saved copy (after a save) wins over the loaded one; `edited` is the draft once something changes.
  const [savedLatest, setSavedLatest] = useState<Availability | null>(null);
  const [edited, setEdited] = useState<Availability | null>(null);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [showSaved, setShowSaved] = useState(false);
  /** Where C41's "Discard" / "Save and leave" go: the link that was clicked (Back by default). */
  const [leaveTo, setLeaveTo] = useState<string>(ROUTES.dashboard);

  useEffect(() => {
    void loadAvailability();
    void loadOverview();
  }, [loadAvailability, loadOverview]);

  const saved = savedLatest ?? loaded;
  const draft = edited ?? saved;
  const isDirty =
    edited !== null &&
    saved !== null &&
    JSON.stringify(edited) !== JSON.stringify(saved);
  const isSaving = save.loading;
  // First visit from C0: the hours start filled in, so saving them unchanged is what finishes setup.
  const needsFirstSave = overview?.isSetUp === false;
  const username = me?.profile?.username;

  /** C40 → C40b. Resolves whether it saved, for "Save and leave". */
  async function handleSave(): Promise<boolean> {
    if (!draft) return false;
    const result = await save.execute(draft);
    if (!result.ok) return false;
    setSavedLatest(result.data);
    void loadOverview();
    setShowSaved(true);
    return true;
  }

  /**
   * Next keeps this page mounted (React Activity, cacheComponents) after navigating away, so reset what
   * shouldn't come back on the next visit: the open dialog, the draft and the saved toast.
   */
  function leave() {
    setDialog(null);
    setEdited(null);
    setShowSaved(false);
    router.push(leaveTo);
  }

  // UX note on C41: "when user is trying to leave entirely before saving the changes". Any in-app link
  // (Back, the sidebar…) asks first with C41; a reload or closing the tab gets the browser's own prompt.
  useEffect(() => {
    if (!isDirty) return;
    function onLinkClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (!(link instanceof HTMLAnchorElement) || link.target === "_blank")
        return;
      const url = new URL(link.href);
      if (
        url.origin !== window.location.origin ||
        url.pathname === window.location.pathname
      )
        return;
      // Capture phase on document: runs before React's handlers, so the link doesn't navigate.
      event.preventDefault();
      event.stopPropagation();
      setLeaveTo(`${url.pathname}${url.search}${url.hash}`);
      setDialog("leave");
    }
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    document.addEventListener("click", onLinkClick, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("click", onLinkClick, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [isDirty]);

  return (
    <div className="@container flex w-full max-w-[1180px] flex-col gap-6 px-4 pt-6 pb-12 sm:px-6 lg:px-10 lg:pt-7 lg:pb-28">
      {/* Back → /bookings; with unsaved changes it asks first (C41, see the effect above). */}
      <PmLinkButton
        href={ROUTES.dashboard}
        className="h-[17px] min-h-0 w-fit gap-1.5 rounded-none p-0 text-[13px] leading-[17px] md:h-[17px] font-medium text-text-secondary [--button-bg-hover:transparent] [--button-bg-pressed:transparent] [--button-bg:transparent] [--button-fg:var(--color-text-secondary)] hover:underline"
      >
        <ArrowLeft className="size-3.5" />
        Bookings
      </PmLinkButton>

      <header className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-[min(100%,280px)] flex-1 flex-col gap-1.5">
          <h1 className="text-2xl leading-[31px] font-semibold text-[#18171d]">
            Availability &amp; pricing
          </h1>
          <p className="text-sm leading-[18px] text-text-secondary">
            Set when people can book you, and what your calls cost.
          </p>
        </div>
        {/* No time-zone picker in Figma: visible, inactive. */}
        <PmButton className="h-[39px] gap-2 rounded-[10px] border border-border-default px-3.5 text-[13px] font-medium [&>svg]:mx-0 [--button-bg-hover:var(--color-surface-muted)] [--button-bg-pressed:var(--color-surface-muted)] [--button-bg:white] [--button-fg:var(--color-text-primary)]">
          <Globe className="size-3.5" />
          Asia/Kolkata (IST)
          <ChevronDown className="size-3" />
        </PmButton>
        <PmButton
          isDisabled={!(isDirty || needsFirstSave) || isSaving}
          onPress={() => void handleSave()}
          className={`h-10 rounded-[10px] px-[18px] text-sm ${isSaving ? savingFillClass : darkFillClass}`}
        >
          {isSaving ? "Saving…" : "Save availability"}
        </PmButton>
      </header>

      {/* Pricing has no design: with unsaved changes it asks first (C42), otherwise it does nothing. */}
      <PmTabs
        selectedKey="availability"
        onSelectionChange={(key) => {
          if (key === "pricing" && isDirty) setDialog("switch-tab");
        }}
        className="w-fit max-w-full"
      >
        <PmTabs.ListContainer className="rounded-xl border border-border-default bg-white">
          <PmTabs.List
            aria-label="Availability and pricing"
            className="gap-1 p-1"
          >
            <PmTabs.Tab
              id="availability"
              className="h-9 w-auto gap-2 rounded-[9px] px-[18px] text-sm font-medium text-text-secondary data-[selected=true]:font-semibold data-[selected=true]:text-white"
            >
              <Calendar className="size-[15px]" />
              Availability
              <PmTabs.Indicator className="rounded-[9px] bg-[#18171d] shadow-none" />
            </PmTabs.Tab>
            <PmTabs.Tab
              id="pricing"
              className="h-9 w-auto gap-2 rounded-[9px] px-[18px] text-sm font-medium text-text-secondary"
            >
              <CurrencyCircleDollar className="size-[15px]" />
              Pricing
            </PmTabs.Tab>
          </PmTabs.List>
        </PmTabs.ListContainer>
      </PmTabs>

      {/* Figma at 1440: 716 + 24 + 360. Stacked until the content area is wide enough for both. */}
      <div className="grid grid-cols-1 items-start gap-6 @4xl:grid-cols-[minmax(0,716fr)_minmax(300px,360fr)]">
        {draft ? (
          <>
            <WeeklyHours
              weekly={draft.weekly}
              onChange={(weekly) => setEdited({ ...draft, weekly })}
            />

            <div className="flex flex-col gap-4">
              <section className={`${cardClass} gap-3`}>
                <h2 className={cardTitleClass}>Unavailable days</h2>
                <p className={cardTextClass}>
                  No one can book you on these days. If your AI agent is on, it
                  still takes brand calls.
                </p>
                {draft.unavailable.map((block) => {
                  const tile = dateTile(block);
                  return (
                    <div
                      key={block.id}
                      className="flex items-center gap-3 rounded-[10px] bg-[#f5f6f9] px-3 py-2.5"
                    >
                      <div className="flex min-w-11 shrink-0 flex-col items-center">
                        <span className="text-[10px] leading-[13px] font-semibold text-[#8a8a96]">
                          {tile.month}
                        </span>
                        <span className="text-[15px] leading-5 font-semibold text-[#18171d]">
                          {tile.days}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                        {block.note && (
                          <span className="truncate text-[13px] leading-[17px] font-semibold text-[#18171d]">
                            {block.note}
                          </span>
                        )}
                        <span className="text-xs leading-4 text-text-secondary">
                          Unavailable all day
                        </span>
                      </div>
                      <PmButton
                        isIconOnly
                        aria-label={`Remove ${tile.month} ${tile.days}`}
                        onPress={() =>
                          setEdited({
                            ...draft,
                            unavailable: draft.unavailable.filter(
                              (item) => item.id !== block.id,
                            ),
                          })
                        }
                        className="-mr-1.5 size-6 min-w-0 rounded-md p-0 text-xs font-normal text-[#8a8a96] [--button-bg-hover:white] [--button-bg-pressed:white] [--button-bg:transparent]"
                      >
                        ✕
                      </PmButton>
                    </div>
                  );
                })}
                <PmButton
                  onPress={() => setDialog("add-days")}
                  className={`h-[35px] w-full rounded-[10px] text-[13px] [--button-fg:#18171d] ${outlineFillClass}`}
                >
                  Add unavailable days
                </PmButton>
              </section>

              <section className={`${cardClass} gap-3.5`}>
                <h2 className={cardTitleClass}>Booking rules</h2>
                <p className={cardTextClass}>
                  Recommended settings — most creators keep these.
                </p>
                {RULES.map((rule) => (
                  <RuleSelect
                    key={rule.key}
                    label={rule.label}
                    options={rule.options}
                    value={draft.rules[rule.key]}
                    onChange={(value) =>
                      setEdited({
                        ...draft,
                        rules: { ...draft.rules, [rule.key]: value },
                      })
                    }
                  />
                ))}
                <PmButton
                  onPress={() =>
                    setEdited({ ...draft, rules: { ...RECOMMENDED_RULES } })
                  }
                  className="h-auto w-fit min-w-0 rounded-none p-0 text-xs font-semibold text-text-primary [--button-bg-hover:transparent] [--button-bg-pressed:transparent] [--button-bg:transparent] hover:underline"
                >
                  Reset to recommended
                </PmButton>
              </section>

              {/* C5 only: information, nothing to set. */}
              <section className={`${cardClass} gap-2.5`}>
                <h2 className={cardTitleClass}>Barter collaborations</h2>
                <p className={cardTextClass}>
                  Whether brands can offer you a product-exchange deal instead
                  of a paid one — based on your Instagram follower count.
                </p>
                <p className="flex items-center gap-2 text-[13px] leading-[17px] font-semibold text-[#18171d]">
                  <span className="size-2 shrink-0 rounded-full bg-[#18171d]" />
                  Available to you — under 10,000 Instagram followers
                </p>
                <p className={cardTextClass}>
                  AI never takes a barter call, even if your AI agent is on.
                  You’ll handle those yourself.
                </p>
              </section>
            </div>
          </>
        ) : (
          <>
            <PmSkeleton className="h-[599px] rounded-[14px]" />
            <div className="flex flex-col gap-4">
              <PmSkeleton className="h-[220px] rounded-[14px]" />
              <PmSkeleton className="h-[257px] rounded-[14px]" />
              <PmSkeleton className="h-[189px] rounded-[14px]" />
            </div>
          </>
        )}
      </div>

      {/* Figma: a pill floating bottom-right (1440 frames); in the page flow on smaller screens. C40b swaps it for the toast. */}
      <div
        className={`flex w-fit max-w-full items-center gap-2.5 rounded-full border border-border-default bg-white py-2 pr-2 pl-4 shadow-[0_8px_24px_rgb(0_0_0/0.14)] lg:fixed lg:right-8 lg:bottom-6 lg:z-20 ${showSaved ? "lg:hidden" : ""}`}
      >
        <Globe className="size-4 shrink-0 text-text-primary" />
        <div className="flex min-w-0 flex-col">
          <span className="text-[11px] leading-[14px] font-medium text-text-secondary">
            Your booking page
          </span>
          {username ? (
            <span className="truncate text-[13px] leading-[17px] font-semibold text-[#18171d]">
              {BOOKING_LINK_DOMAIN}/{username}
            </span>
          ) : (
            <PmSkeleton className="h-[17px] w-[110px] rounded" />
          )}
        </div>
        <PmButton
          isDisabled={!username}
          onPress={() =>
            void navigator.clipboard?.writeText(
              `${BOOKING_LINK_DOMAIN}/${username}`,
            )
          }
          className={`h-[35px] shrink-0 rounded-full px-3.5 text-[13px] [--button-fg:#18171d] ${outlineFillClass}`}
        >
          Copy
        </PmButton>
        {/* No booking page design: visible, inactive. */}
        <PmButton
          className={`h-[33px] shrink-0 gap-2 rounded-full px-3.5 text-[13px] [&>svg]:mx-0 ${darkFillClass}`}
        >
          <ArrowUpRight className="size-3.5" />
          Open
        </PmButton>
      </div>

      {draft && (
        <UnavailableDaysModal
          isOpen={dialog === "add-days"}
          onOpenChange={(isOpen) => setDialog(isOpen ? "add-days" : null)}
          existing={draft.unavailable}
          onAdd={(block) =>
            setEdited({
              ...draft,
              unavailable: [...draft.unavailable, block].sort((a, b) =>
                a.from.localeCompare(b.from),
              ),
            })
          }
        />
      )}

      {/* C41 — leaving (Back, sidebar…) with unsaved changes. */}
      <UnsavedChangesModal
        isOpen={dialog === "leave"}
        onClose={() => setDialog(null)}
        isSaving={isSaving}
        body="You changed your weekly hours. If you leave now, these changes won’t be saved."
        confirmLabel="Save and leave"
        dismissLabel="Keep editing"
        onDiscard={leave}
        onConfirm={async () => {
          if (await handleSave()) leave();
        }}
      />

      {/* C42 — Pricing with unsaved changes. There is no Pricing page yet, so both actions stay on Availability. */}
      <UnsavedChangesModal
        isOpen={dialog === "switch-tab"}
        onClose={() => setDialog(null)}
        isSaving={isSaving}
        body="You changed your weekly hours. Save them before you switch to Pricing, or they’ll be lost."
        confirmLabel="Save availability"
        dismissLabel="Stay on Availability"
        onDiscard={() => {
          setEdited(null);
          setDialog(null);
        }}
        onConfirm={async () => {
          if (await handleSave()) setDialog(null);
        }}
      />

      {/* C40b */}
      {showSaved && (
        <StatusToast
          message="Availability saved · Your booked calls stay as they are"
          onClose={() => setShowSaved(false)}
        />
      )}
    </div>
  );
}

type RuleSelectProps = {
  label: string;
  options: { value: number; label: string }[];
  value: number;
  onChange: (value: number) => void;
};

/** A booking rule row: label + Figma's grey select ("15 min ⌄"). */
function RuleSelect({ label, options, value, onChange }: RuleSelectProps) {
  const selected = options.find((option) => option.value === value);
  return (
    <PmSelect
      value={value}
      onChange={(key) => key !== null && onChange(Number(key))}
      className="flex-row items-center gap-2.5"
    >
      <PmLabel className="min-w-0 flex-1 text-[13px] leading-[17px] font-medium text-text-primary">
        {label}
      </PmLabel>
      <PmSelect.Trigger className="h-[31px] min-h-0 w-auto shrink-0 items-center gap-1.5 rounded-lg border-0 bg-[#f5f6f9] px-2.5 py-0 text-[13px] font-medium text-[#18171d] shadow-none">
        <PmSelect.Value className="text-[13px] leading-[17px] whitespace-nowrap">
          {selected?.label ?? value}
        </PmSelect.Value>
        <PmSelect.Indicator className="static m-0 size-[11px] text-text-primary">
          <ChevronDown className="size-[11px]" />
        </PmSelect.Indicator>
      </PmSelect.Trigger>
      {/* No list in Figma for these: C25's time list look. */}
      <PmSelect.Popover
        placement="bottom end"
        className="min-w-[140px] rounded-[10px] border border-border-default bg-white p-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.14)]"
      >
        <PmListBox aria-label={label} className="p-0 [&>*+*]:mt-0.5">
          {options.map((option) => (
            <PmListBox.Item
              key={option.value}
              id={option.value}
              textValue={option.label}
              className="h-[31px] min-h-0 gap-0 rounded-md px-2.5 py-[7px] text-[13px] leading-[17px] font-normal text-[#18171d] hover:bg-[#f5f6f9] data-[focused=true]:bg-[#f5f6f9] data-[selected=true]:bg-[#f5f6f9] data-[selected=true]:font-semibold"
            >
              {({ isSelected }) => (
                <>
                  <span className="flex-1">{option.label}</span>
                  {isSelected && <Check className="size-3 text-[#18171d]" />}
                </>
              )}
            </PmListBox.Item>
          ))}
        </PmListBox>
      </PmSelect.Popover>
    </PmSelect>
  );
}

type UnsavedChangesModalProps = {
  isOpen: boolean;
  onClose: () => void;
  isSaving: boolean;
  body: ReactNode;
  confirmLabel: string;
  dismissLabel: string;
  onDiscard: () => void;
  onConfirm: () => void;
};

/** C41 / C42 — "Save changes to availability?": Discard | Save…, and a text action to stay. */
function UnsavedChangesModal({
  isOpen,
  onClose,
  isSaving,
  body,
  confirmLabel,
  dismissLabel,
  onDiscard,
  onConfirm,
}: UnsavedChangesModalProps) {
  return (
    <PmModal.Backdrop
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      isDismissable={!isSaving}
      isKeyboardDismissDisabled={isSaving}
      variant="transparent"
      className={modalBackdropClass}
    >
      <PmModal.Container placement="center" className="p-4">
        <PmModal.Dialog className="w-full max-w-none gap-3.5 rounded-[18px] bg-white p-6 shadow-[0_8px_24px_rgb(0_0_0/0.2)] sm:w-[440px]">
          <PmModal.Heading className="text-lg leading-[23px] font-semibold text-[#18171d]">
            Save changes to availability?
          </PmModal.Heading>
          <p className="text-sm leading-[21px] text-text-secondary">{body}</p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <PmButton
              isDisabled={isSaving}
              onPress={onDiscard}
              className={`h-[42px] w-full rounded-[10px] text-sm [--button-fg:#18171d] disabled:opacity-100 ${outlineFillClass}`}
            >
              Discard
            </PmButton>
            <PmButton
              isDisabled={isSaving}
              onPress={onConfirm}
              className={`h-10 w-full rounded-[10px] text-sm ${isSaving ? savingFillClass : darkFillClass}`}
            >
              {isSaving ? "Saving…" : confirmLabel}
            </PmButton>
          </div>
          <PmButton
            isDisabled={isSaving}
            onPress={onClose}
            className="h-auto w-full min-w-0 rounded-none p-0 text-[13px] leading-[17px] font-semibold text-text-primary [--button-bg-hover:transparent] [--button-bg-pressed:transparent] [--button-bg:transparent] hover:underline disabled:opacity-100"
          >
            {dismissLabel}
          </PmButton>
        </PmModal.Dialog>
      </PmModal.Container>
    </PmModal.Backdrop>
  );
}
