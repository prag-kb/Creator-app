import type { Metadata } from "next";
import { FreshOnNavigate } from "@/components/shared/FreshOnNavigate";
import { AvailabilitySettings } from "@/features/availability";

export const metadata: Metadata = {
  title: "Availability",
};

export default function AvailabilityPage() {
  return (
    <FreshOnNavigate>
      <AvailabilitySettings />
    </FreshOnNavigate>
  );
}
