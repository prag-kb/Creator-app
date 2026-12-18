import Image from "next/image";
import { PmButton } from "@/components/ui";
import { ChevronDown, VerificationBadge } from "@/components/icons";
import { DEMO_SITE } from "@/constants/demoContent";
import { accentButtonClass, outlineButtonClass, siteCardClass } from "@/styles/site";

/** Left column: cover + avatar profile card, then Highlights. */
export function ProfileColumn({ avatarSrc }: { avatarSrc: string }) {
  return (
    <div className="flex flex-col gap-4">
      <section className={`overflow-hidden ${siteCardClass}`}>
        {/* Fixed width/height (not `fill`): the images keep their size even if a parent's CSS is missing. */}
        <Image
          src={DEMO_SITE.coverSrc}
          alt=""
          width={336}
          height={352}
          loading="eager"
          className="h-[352px] w-full rounded-2xl object-cover"
        />

        <div className="flex flex-col items-center px-6 pb-6 text-center">
          {/*
            Frame = the creator's chosen colour (--site-accent), so it changes with the swatch.
            Demo JPG (~1.3 MB) is optimised by Next. The API's /api/ avatar is already cropped to its final size, so it
            skips the optimizer (which would need extra config for the ?v= query string).
          */}
          <Image
            src={avatarSrc}
            alt=""
            width={96}
            height={96}
            unoptimized={avatarSrc.startsWith("/api/")}
            className="-mt-12 size-24 rounded-full border-[3px] border-[var(--site-accent)] object-cover"
          />

          <h2 className="mt-4 flex items-center gap-1.5 text-xl font-semibold text-text-primary">
            {DEMO_SITE.name}
            <VerificationBadge className="size-4" aria-label="Verified" />
          </h2>
          <p className="mt-2 text-[13px] leading-5 text-text-secondary">
            {DEMO_SITE.bio} <span className="font-semibold text-[var(--site-accent)]">see more</span>
          </p>

          <div className="mt-5 flex w-full gap-3">
            <PmButton className={`h-10 flex-1 rounded-lg text-sm font-semibold ${accentButtonClass}`}>
              Send Enquiry
            </PmButton>
            <PmButton className={`h-10 flex-1 gap-1.5 rounded-lg text-sm font-semibold ${outlineButtonClass}`}>
              Connect
              <ChevronDown className="size-3" />
            </PmButton>
          </div>
        </div>
      </section>

      <section className={`p-5 ${siteCardClass}`}>
        <h3 className="text-sm font-semibold text-text-primary">Highlights</h3>
        <ul className="mt-4 flex gap-4 overflow-hidden">
          {DEMO_SITE.highlights.map((label) => (
            <li key={label} className="flex shrink-0 flex-col items-center gap-2">
              <Image
                src={DEMO_SITE.highlightSrc}
                alt=""
                width={48}
                height={48}
                className="size-12 rounded-xl object-cover"
              />
              <span className="text-[11px] text-text-secondary">{label}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
