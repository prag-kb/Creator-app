import Link from "next/link";
import { PmLink } from "@/components/ui";
import { AuthModalTrigger } from "@/features/auth";

const NAV_ITEMS = ["Nav 1", "Nav 2", "Nav 3", "Nav 4"];

/**
 * Lo-fi top bar. Figma (1440 wide): 64 tall, 24 side padding, 112×24 logo block,
 * nav starting at x≈416 (not centred), Sign In + dark "Join as a Creator" on the right.
 * Both right-hand buttons open the sign-in modal (3a).
 */
export function LandingHeader() {
  return (
    <header className="flex h-16 items-center gap-4 border-b border-line bg-bar px-4 sm:px-6">
      <Link
        href="/"
        aria-label="Creators.app home"
        className="block h-6 w-20 shrink-0 bg-block-strong sm:w-28"
      />

      {/* Figma places the nav 280px after the logo at 1440 (16 of it is the header gap); scale with the viewport. */}
      <nav aria-label="Main" className="ml-[clamp(1rem,18.33vw,16.5rem)] hidden lg:block">
        <ul className="flex items-center gap-8 text-sm text-ink-body">
          {NAV_ITEMS.map((item) => (
            <li key={item}>
              <PmLink
                href="#"
                className="text-sm text-ink-body no-underline transition-colors hover:text-ink hover:no-underline"
              >
                {item}
              </PmLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ml-auto flex items-center gap-6">
        <AuthModalTrigger
          variant="ghost"
          className="h-auto px-0 font-medium text-ink [--button-bg-hover:transparent] hover:underline md:h-auto"
        >
          Sign In
        </AuthModalTrigger>
        <AuthModalTrigger
          variant="primary"
          className="h-[34px] rounded-[4px] px-4 font-normal [--button-bg-hover:var(--color-ink-heading)] [--button-bg:var(--color-ink)] [--button-fg:white] md:h-[34px]"
        >
          Join as a Creator
        </AuthModalTrigger>
      </div>
    </header>
  );
}
