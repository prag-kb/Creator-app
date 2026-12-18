import type { Metadata } from "next";
import { AvailabilitySettings } from "@/features/availability";

export const metadata: Metadata = {
  title: "Availability",
};

/** Bookings → Availability (C5): weekly hours, unavailable days, booking rules. */
export default function AvailabilityPage() {
  return <AvailabilitySettings />;
}
