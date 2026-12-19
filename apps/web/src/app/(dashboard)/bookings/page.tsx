import type { Metadata } from "next";
import { BookingsHome } from "@/features/bookings";

export const metadata: Metadata = {
  title: "Bookings",
};

export default function BookingsPage() {
  return <BookingsHome />;
}
