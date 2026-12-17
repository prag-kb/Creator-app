/** Class strings shared across features (auth, onboarding…), so every screen matches Figma the same way. */

/** Full-width dark primary button (Continue, Log In, Verify…): 48 tall, radius 10. Disabled = grey fill. */
export const primaryButtonClass =
  "h-12 rounded-[10px] text-sm font-semibold md:h-12 " +
  "[--button-bg:var(--color-text-primary)] [--button-bg-hover:var(--color-text-secondary)] [--button-fg:white] " +
  "disabled:opacity-100 disabled:[--button-bg:var(--color-surface-disabled)] disabled:[--button-fg:var(--color-text-disabled)]";

/** Small text-only action (Edit, Forgot password?). */
export const textButtonClass =
  "h-auto min-w-0 px-0 text-sm font-semibold text-text-primary [--button-bg-hover:transparent] hover:underline md:h-auto";
