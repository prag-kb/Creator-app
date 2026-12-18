import { DashboardShell } from "@/features/dashboard";

/** Every dashboard page (Bookings, Availability…) sits inside the sidebar shell. */
export default function DashboardLayout({ children }: LayoutProps<"/">) {
  return <DashboardShell>{children}</DashboardShell>;
}
