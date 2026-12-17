/** Buttons filled with the creator's chosen colour (--site-accent / --site-accent-hover on the site root). */
export const accentButtonClass =
  "[--button-bg:var(--site-accent)] [--button-bg-hover:var(--site-accent-hover)] [--button-fg:white]";

/** White button with a light border (Connect, Members Only…). */
export const outlineButtonClass =
  "border border-border-default [--button-bg:white] [--button-bg-hover:var(--color-surface-chip)] [--button-fg:var(--color-text-primary)]";

/** Figma: the site's cards (profile, Highlights, subscriptions) are grey-filled with no border. */
export const siteCardClass = "rounded-2xl bg-surface-chip";
