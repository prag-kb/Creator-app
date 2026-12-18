import type { Moment } from "moment";
import { Clock } from "@/components/icons";
import { initialOf } from "@/constants/bookingsDemo";
import { respondIn } from "@/lib/callTime";
import type { CallPerson, CallRequest } from "@/types/bookings";

/** Small pieces shared by the calls dashboard (C1), the request panel (C23) and the decline modal (C36). */

/** "Priya" from "Priya Sharma" (Figma: "Message from Priya", "Decline Priya’s request?"). */
export function firstNameOf(person: CallPerson): string {
  return person.name.trim().split(/\s+/)[0];
}

/** Round initial placeholder ("P"): 24 on cards, 40 on the Next call card, 52 in the panel. Size and colours via className. */
export function PersonAvatar({ person, className }: { person: CallPerson; className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center rounded-full font-semibold ${className}`}
    >
      {initialOf(person.name)}
    </span>
  );
}

/** Orange "Respond in 22h" chip (request card and panel header). */
export function RespondInChip({ request, now }: { request: CallRequest; now: Moment }) {
  return (
    <span className="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full bg-[#fff4e5] px-2.5 text-[11px] leading-[14px] font-medium whitespace-nowrap text-[#b06810]">
      <Clock className="size-[11px] shrink-0" />
      Respond in {respondIn(request, now)}
    </span>
  );
}

/** "1 other request for this time" / "2 other requests for this time". */
export function otherRequestsText(count: number): string {
  return `${count} other ${count === 1 ? "request" : "requests"} for this time`;
}
