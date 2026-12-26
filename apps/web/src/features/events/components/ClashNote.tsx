import type { ReactNode } from "react";
import moment from "moment";
import type { Clash } from "@creatorapp/shared";
import { Warning } from "@/components/icons";
import { formatTime, formatTimeRange } from "@/lib/callTime";

// Shown under an event or a call that is at the same time as something else.
export function ClashNote({ clash, children }: { clash: Clash; children?: ReactNode }) {
  return (
    <div className="flex basis-full flex-wrap items-center gap-3 rounded-[10px] bg-[#fff4e5] px-3 py-2.5 text-[13px] leading-[18px]">
      <Warning className="size-4 shrink-0 text-[#8a4b06]" />
      <p className="min-w-52 flex-1">
        <strong className="font-semibold">Clashes with {clash.withTitle}.</strong> {whatHappens(clash)}
      </p>
      {children}
    </div>
  );
}

function whatHappens({ freeSlot, movesAt }: Clash) {
  if (!freeSlot || !movesAt) return "There is no free time to move it to, so please change one of them.";
  const day = moment(freeSlot.startsAt).format("ddd, MMM D");
  const time = formatTimeRange(freeSlot.startsAt, freeSlot.endsAt);
  return `If you change nothing by ${formatTime(movesAt)}, this moves to ${day}, ${time}.`;
}
