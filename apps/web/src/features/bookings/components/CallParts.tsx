import type { Moment } from "moment";
import { Clock } from "@/components/icons";
import { initialOf } from "@/constants/bookings";
import { respondIn } from "@/lib/callTime";
import type { CallPerson, CallRequest } from "@purplemerit/shared";


export function firstNameOf(person: CallPerson): string {
  return person.name.trim().split(/\s+/)[0];
}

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

export function RespondInChip({ request, now }: { request: CallRequest; now: Moment }) {
  return (
    <span className="inline-flex h-[22px] shrink-0 items-center gap-1.5 rounded-full bg-[#fff4e5] px-2.5 text-[11px] leading-[14px] font-medium whitespace-nowrap text-[#b06810]">
      <Clock className="size-[11px] shrink-0" />
      Respond in {respondIn(request, now)}
    </span>
  );
}

export function otherRequestsText(count: number): string {
  return `${count} other ${count === 1 ? "request" : "requests"} for this time`;
}
