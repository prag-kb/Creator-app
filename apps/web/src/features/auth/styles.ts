/** Class strings shared by every auth step, so all steps match Figma the same way. */

/** Full-width dark primary button (Continue with Email, Log In…): 48 tall, radius 10. Disabled = grey fill. */
export const authPrimaryButtonClass =
  "h-12 rounded-[10px] text-sm font-semibold md:h-12 " +
  "[--button-bg:var(--color-text-primary)] [--button-bg-hover:var(--color-text-secondary)] [--button-fg:white] " +
  "disabled:opacity-100 disabled:[--button-bg:var(--color-surface-disabled)] disabled:[--button-fg:var(--color-text-disabled)]";

/** Text input inside the auth card: 56 tall, 16px text (also stops iOS zooming on focus). */
export const authInputClass = "h-14 w-full px-4 text-base sm:text-base";

/** Small text-only action (Edit, Forgot password?). */
export const authTextButtonClass =
  "h-auto min-w-0 px-0 text-sm font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline md:h-auto";
