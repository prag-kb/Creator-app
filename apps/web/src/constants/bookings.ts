/** Booking link domain (Figma: "creator.link/aisha"); the username comes from the signed-in profile. */
export const BOOKING_LINK_DOMAIN = "creator.link";

/** Initial for the round avatar placeholder ("P"). */
export function initialOf(name: string): string {
  return name.trim().charAt(0).toUpperCase();
}
