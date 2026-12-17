import { PmButton } from "@/components/ui";

/**
 * Lo-fi hero. Figma "Hero" frame: vertical auto layout, 1440 × 1331 fixed,
 * padding 96 / 24 / 96 / 24, gap 20, fill #FAFAFA, children centred.
 */
export function LandingHero() {
  return (
    <section className="flex flex-col items-center gap-5 px-6 py-16 text-center md:py-24 lg:min-h-[1331px]">
      <p className="text-xs leading-4 tracking-[0.1em] text-ink-subtle uppercase">
        Placeholder eyebrow text
      </p>

      <h1 className="max-w-[720px] text-[32px] leading-[1.2] font-bold text-ink-heading md:text-[40px] lg:text-[48px]">
        Lo-Fi Dummy Headline Goes Here
      </h1>

      <p className="max-w-[560px] text-base leading-6 text-ink-muted md:text-lg md:leading-6">
        Placeholder supporting copy for the dummy landing page. This text stands in for real
        messaging until content is finalized.
      </p>

      <div className="flex flex-wrap justify-center gap-3">
        <PmButton
          variant="primary"
          className="h-10 rounded-[4px] px-6 font-normal [--button-bg-hover:var(--color-ink-body)] [--button-bg:var(--color-graphite)] [--button-fg:white] md:h-10"
        >
          Get Started
        </PmButton>
        <PmButton
          variant="outline"
          className="h-10 rounded-[4px] border-line-strong px-6 font-normal [--button-bg:white] [--button-fg:var(--color-ink-heading)] md:h-10"
        >
          Learn More
        </PmButton>
      </div>

      <div
        role="img"
        aria-label="Image placeholder"
        className="flex aspect-[1000/460] w-full max-w-[1000px] items-center justify-center bg-block"
      >
        <span className="text-xs tracking-[0.1em] text-ink-subtle uppercase">
          Image placeholder
        </span>
      </div>
    </section>
  );
}
