import type { Metadata } from "next";
import { FreshOnNavigate } from "@/components/shared/FreshOnNavigate";
import { BookingsHome } from "@/features/bookings";

export const metadata: Metadata = {
  title: "Bookings",
};

export default function BookingsPage() {
  return (
    <FreshOnNavigate>
      <BookingsHome />
    </FreshOnNavigate>
  );
}
