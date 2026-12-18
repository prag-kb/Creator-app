import { PmButton } from "@/components/ui";
import { ChevronDown, EventDot } from "@/components/icons";
import { DEMO_SITE } from "@/constants/demoContent";
import { accentButtonClass, siteCardClass } from "@/styles/site";

/** Figma: the creator's colour in the top-left corner fading to near-black at the bottom-right. */
const eventBackground = "linear-gradient(140deg, var(--site-accent) 0%, #241f3d 58%, #18161f 100%)";

/** Right column: Upcoming Event card (with carousel dots), then Subscriptions. */
export function SideColumn() {
  const { event, subscriptions } = DEMO_SITE;

  return (
    <div>
      <section
        className="relative flex flex-col overflow-hidden rounded-[20px] p-[18px] text-white"
        style={{ background: eventBackground }}
      >
        {/* Figma's single soft circle (not exportable), drawn in CSS. */}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-[-63px] right-[-58px] size-[180px] rounded-full bg-white/10"
        />

        <span className="relative inline-flex w-fit items-center gap-1.5 rounded-md bg-white/15 px-2 py-1 text-[9px] leading-3 font-semibold tracking-wide uppercase">
          <EventDot className="size-[5px]" />
          {event.label}
        </span>

        {/* max-width makes the title break after "Building a", as in Figma. */}
        <h3 className="relative mt-[88px] max-w-[190px] text-[17px] leading-[1.35] font-semibold">
          {event.title}
        </h3>
        <p className="relative mt-2 text-xs text-white/60">{event.when}</p>

        <PmButton className="relative mt-3 h-[30px] w-fit rounded-[9px] px-3.5 text-[13px] font-semibold [--button-bg-hover:white] [--button-bg:white] [--button-fg:var(--color-text-primary)] md:h-[30px]">
          {event.action}
        </PmButton>
      </section>

      <div className="mt-3 flex justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: event.slides }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 rounded-full ${index === 0 ? "w-4 bg-text-primary" : "w-1.5 bg-[#d4d3d8]"}`}
          />
        ))}
      </div>

      <div className="mt-5 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text-primary">Subscriptions</h3>
        <span className="flex items-center gap-0.5 text-xs font-semibold text-text-primary">
          View all
          <ChevronDown className="size-2.5 -rotate-90" />
        </span>
      </div>

      <ul className="mt-3 flex flex-col gap-3">
        {subscriptions.map((plan) => (
          <li key={plan.id} className={`p-4 ${siteCardClass}`}>
            <p className="text-sm font-semibold text-text-primary">{plan.name}</p>
            <p className="mt-1 text-text-primary">
              <span className="text-xl font-semibold">{plan.price}</span>
              <span className="text-xs text-text-secondary"> {plan.period}</span>
            </p>
            <p className="mt-1 text-xs text-text-secondary">{plan.perks}</p>
            <PmButton
              fullWidth
              className={`mt-3 h-9 rounded-lg text-[13px] font-semibold ${accentButtonClass}`}
            >
              Subscribe
            </PmButton>
          </li>
        ))}
      </ul>
    </div>
  );
}
