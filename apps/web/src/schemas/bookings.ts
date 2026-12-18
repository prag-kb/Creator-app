import { z } from "zod";

/** Bookings schemas (one file per feature). */

/** C36 message box: Figma's "0 / 300" counter. */
export const DECLINE_MESSAGE_MAX = 300;

/** C36 — Decline · Fan: a reason, an optional note, and whether to send the booking link. */
export const declineFormSchema = z.object({
  reason: z.enum(["not-available", "not-offered", "fully-booked", "other"]),
  message: z.string().trim().max(DECLINE_MESSAGE_MAX),
  sendBookingLink: z.boolean(),
});
export type DeclineFormValues = z.infer<typeof declineFormSchema>;
