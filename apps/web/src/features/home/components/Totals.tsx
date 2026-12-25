import type { BookingStats } from "@creatorapp/shared";
import { Broadcast, Calendar, Phone, VideoCamera } from "@/components/icons";

export function Totals({ stats }: { stats: BookingStats }) {
  const totals = [
    { label: "Bookings", Icon: Calendar, value: stats.totalBookings, change: stats.weeklyChange.bookings },
    { label: "Video calls", Icon: VideoCamera, value: stats.totalVideoCalls, change: stats.weeklyChange.video },
    { label: "Audio calls", Icon: Phone, value: stats.totalAudioCalls, change: stats.weeklyChange.audio },
    { label: "Live streams", Icon: Broadcast, value: stats.totalLiveStreams, change: stats.weeklyChange.live },
  ];

  return (
    <section aria-labelledby="totals-title">
      <h2 id="totals-title" className="mb-3 text-[17px] font-semibold">
        Your totals
      </h2>
      <ul className="grid grid-cols-2 gap-5 rounded-2xl border border-border-default p-5 text-sm @3xl:grid-cols-4">
        {totals.map(({ label, Icon, value, change }) => (
          <li key={label}>
            <p className="flex items-center gap-2 text-text-secondary">
              <Icon className="size-4 text-cocoa" />
              {label}
            </p>
            <p className="my-1 text-[22px] leading-7 font-semibold">{value.toLocaleString("en-IN")}</p>
            <p className="text-[13px] text-text-secondary">
              <span className="font-semibold text-[#24752a]">+{change}</span> from last week
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
