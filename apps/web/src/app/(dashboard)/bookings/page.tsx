import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bookings",
};

/**
 * Dashboard → Bookings.
 * PLACEHOLDER route so 3g's buttons have somewhere to land. Replaced by C0 / C1 when built.
 */
export default function BookingsPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-white p-6">
      <h1 className="text-xl font-semibold text-text-primary">Bookings</h1>
    </main>
  );
}
