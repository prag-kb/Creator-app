import type { Metadata } from "next";
import { AvailabilitySettings } from "@/features/availability";

export const metadata: Metadata = {
  title: "Availability",
};

export default function AvailabilityPage() {
  return <AvailabilitySettings />;
}
