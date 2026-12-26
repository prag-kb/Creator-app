import moment from "moment";
import type { UpcomingCall } from "@creatorapp/shared";
import { formatTime, modeLabel } from "@/lib/callTime";
import { HomeCard } from "./HomeCard";

export function LaterCalls({ calls }: { calls: UpcomingCall[] }) {
  return (
    <HomeCard title="After that">
      <ul className="grid gap-3">
        {calls.map((call) => (
          <li key={call.id} className="flex gap-3">
            <span className="w-14 shrink-0 text-text-secondary">{moment(call.startsAt).format("ddd D")}</span>
            <div>
              <p className="font-semibold">{call.person.name}</p>
              <p className="text-text-secondary">
                {formatTime(call.startsAt)}, {modeLabel(call.mode).toLowerCase()}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </HomeCard>
  );
}
