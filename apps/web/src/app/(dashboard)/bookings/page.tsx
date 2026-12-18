import type { Metadata } from "next";
import { BookingsHome } from "@/features/bookings";

export const metadata: Metadata = {
  title: "Bookings",
};

/** Dashboard → Bookings: C0 first-time intro, then C1 calls (requests + upcoming). */
export default function BookingsPage() {
  return <BookingsHome />;
}
