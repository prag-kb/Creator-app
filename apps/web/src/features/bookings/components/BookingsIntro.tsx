"use client";

import { PmLinkButton } from "@/components/ui";
import { ArrowUpRight, Calendar, Handshake } from "@/components/icons";
import { ROUTES } from "@/lib/routes";

/** Figma's light grey chips (step numbers, avatar, "Optional"). */
const chipClass = "bg-[#f5f6f9] text-text-primary";

/**
 * Hero "Visual" (360 × 300): three faint rings, the tilted Priya request card and the Nike tag.
 * A picture of the product, not real controls, so plain elements, hidden from assistive tech.
 */
function HeroVisual() {
  return (
    <div aria-hidden="true" className="relative hidden h-[300px] w-[360px] shrink-0 min-[1360px]:block">
      <span className="absolute -top-[60px] left-5 size-[420px] rounded-full border-[1.5px] border-white/[0.07]" />
      <span className="absolute top-0 left-20 size-[300px] rounded-full border-[1.5px] border-white/[0.09]" />
      <span className="absolute top-[60px] left-[140px] size-[180px] rounded-full border-[1.5px] border-white/[0.12]" />

      <div className="absolute top-[70px] left-10 flex w-[260px] origin-top-left rotate-[3deg] flex-col gap-2.5 rounded-[14px] bg-white p-4 shadow-[0_8px_24px_rgb(0_0_0/0.25)]">
        <div className="flex items-center gap-2">
          <span className={`flex size-6 shrink-0 items-center justify-center rounded-full text-[9px] font-semibold ${chipClass}`}>
            P
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <span className="text-[13px] leading-[17px] font-semibold text-action-dark">Priya Sharma</span>
            <span className="text-[11px] leading-[14px] whitespace-nowrap text-text-secondary">
              Video · 30 min · Thu 4:00 PM
            </span>
          </span>
          <span className="text-[13px] leading-[17px] font-semibold text-action-dark">₹1,500</span>
        </div>
        <div className="flex items-start gap-1.5">
          <span className="flex h-[35px] flex-1 items-center justify-center rounded-[10px] border border-border-default text-[13px] font-semibold text-action-dark">
            Decline
          </span>
          <span className="flex h-[33px] flex-1 items-center justify-center rounded-[10px] bg-action-dark text-[13px] font-semibold text-white">
            Accept
          </span>
        </div>
      </div>

      <div className="absolute top-[210px] left-[150px] flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1.5 shadow-[0_8px_24px_rgb(0_0_0/0.2)]">
        <Handshake className="size-3 text-action-dark" />
        <span className="text-[11px] leading-[14px] font-semibold whitespace-nowrap text-action-dark">
          Nike wants a collab call
        </span>
      </div>
    </div>
  );
}

/**
 * C0 — Bookings: First-time intro (Hero + Get started). Shown on /bookings until the creator saves
 * availability for the first time. Figma Main: 40 / 40 / 48 / 40 padding, 20 between header, hero and checklist.
 */
export function BookingsIntro() {
  return (
    // Figma's C0 Main starts at x 266 (other dashboard frames at 260, as the shell does): 46px left keeps C0 exact.
    <div className="flex flex-col gap-5 px-4 pt-6 pb-10 sm:px-6 sm:pt-8 lg:pt-10 lg:pr-10 lg:pb-12 lg:pl-[46px]">
      <header className="flex flex-col gap-1">
        <h1 className="text-[28px] leading-9 font-semibold text-action-dark">Bookings</h1>
        <p className="text-sm leading-[18px] text-text-secondary">Get booked for 1:1 calls by fans and brands.</p>
      </header>

      {/* Intro Hero: #18171d, r24, 52 / 56 padding, copy + visual 40 apart. */}
      <section
        aria-labelledby="bookings-intro-title"
        className="flex items-center gap-10 overflow-hidden rounded-3xl bg-action-dark px-6 py-8 sm:px-10 sm:py-10 lg:px-14 lg:py-[52px]"
      >
        <div className="flex min-w-0 flex-1 flex-col items-start gap-[18px]">
          <p className="text-xs leading-4 font-semibold tracking-[2px] text-[#aaa8b4]">BOOKINGS · 1:1 CALLS</p>
          <h2
            id="bookings-intro-title"
            className="max-w-[492px] text-[28px] leading-[34px] font-semibold text-white sm:text-[38px] sm:leading-[46px]"
          >
            Get paid for your time,
            <br />
            and let brands come to you
          </h2>
          <p className="max-w-[520px] text-base leading-[25px] text-[#c8c7d0]">
            Fans book paid video or voice calls with you. Brands book calls to talk collabs. You set the hours and
            prices — and approve every request.
          </p>
          <PmLinkButton
            href={ROUTES.availability}
            className="h-12 gap-2 rounded-xl px-[22px] text-[15px] font-semibold md:h-12 [--button-bg-hover:var(--color-surface-base)] [--button-bg:var(--color-surface-raised)] [--button-fg:var(--color-action-dark)]"
          >
            Set up bookings
            <ArrowUpRight className="m-0 size-4" />
          </PmLinkButton>
          <p className="text-[13px] leading-[17px] text-[#9695a0]">
            Takes about 3 minutes. Nothing goes live until you share your link.
          </p>
        </div>
        <HeroVisual />
      </section>

      {/* Get started: r20 bordered card, head row + two steps side by side (stacked on phones). */}
      <section aria-labelledby="bookings-get-started" className="rounded-[20px] border border-border-default">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-2 border-b border-border-default px-5 py-[18px] sm:px-7">
          {/* Figma reads "GET STARTED · 2 STEPS + 2 s OPTIONAL" (a typo); the stray "+ 2 s OPTIONAL" is dropped. */}
          <h2 id="bookings-get-started" className="text-xs leading-4 font-semibold tracking-[1.6px] text-text-secondary">
            GET STARTED · 2 STEPS
          </h2>
          <span className="flex-1" />
          <span aria-hidden="true" className="flex gap-1">
            <span className="h-1 w-7 rounded-xs bg-border-default" />
            <span className="h-1 w-7 rounded-xs bg-border-default" />
          </span>
          <span className="text-xs leading-4 font-medium text-text-secondary">0 of 2 done</span>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-2">
          <li className="flex flex-col items-start gap-2.5 border-b border-border-default px-5 pt-6 pb-7 sm:px-7 md:border-r md:border-b-0">
            <span className={`flex size-[30px] items-center justify-center rounded-lg text-[13px] font-semibold ${chipClass}`}>
              1
            </span>
            <h3 className="text-[17px] leading-[22px] font-semibold text-action-dark">Set your hours &amp; prices</h3>
            <p className="text-sm leading-[21px] text-text-secondary">
              Pick when people can book you and what each call costs — all on one page.
            </p>
            <span aria-hidden="true" className="h-1" />
            <PmLinkButton
              href={ROUTES.availability}
              className="h-[33px] gap-2 rounded-[10px] px-3.5 text-[13px] font-semibold md:h-[33px] [--button-bg-hover:var(--color-action-dark-hover)] [--button-bg:var(--color-action-dark)] [--button-fg:var(--color-text-inverse)]"
            >
              <Calendar className="m-0 size-3.5" />
              Set hours &amp; prices
            </PmLinkButton>
          </li>
          {/* Step 2 has no button or page in Figma: information only. */}
          <li className="flex flex-col items-start gap-2.5 px-5 pt-6 pb-7 sm:px-7">
            <span className={`flex size-[30px] items-center justify-center rounded-lg text-[13px] font-semibold ${chipClass}`}>
              2
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[17px] leading-[22px] font-semibold text-action-dark">Let AI take brand calls</h3>
              <span className={`rounded-full px-2.5 py-1 text-[11px] leading-[14px] font-medium ${chipClass}`}>
                Optional
              </span>
            </div>
            <p className="text-sm leading-[21px] text-text-secondary">
              Your AI agent talks in your voice, finds out budget and timeline, and sends you a summary.
            </p>
            <span aria-hidden="true" className="h-1" />
          </li>
        </ol>
      </section>
    </div>
  );
}
