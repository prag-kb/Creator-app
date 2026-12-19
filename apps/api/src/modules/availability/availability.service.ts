import type { Availability } from "@purplemerit/shared";
import type { AvailabilityRepository } from "./availability.repository.js";
import { buildDefaultAvailability } from "./defaultAvailability.js";

export type AvailabilityService = {
  /** The saved page, or Figma's defaults (not saved) before the first save. */
  get(userId: string): Promise<Availability>;
  /** Saves the whole page. The first save finishes bookings setup (C0 → C1). */
  save(userId: string, value: Availability): Promise<Availability>;
};

export function createAvailabilityService(deps: {
  availability: AvailabilityRepository;
  now: () => Date;
}): AvailabilityService {
  return {
    async get(userId) {
      const stored = await deps.availability.find(userId);
      return stored ?? buildDefaultAvailability(deps.now());
    },

    async save(userId, { timeZone, weekly, unavailable, rules }) {
      const value: Availability = { timeZone, weekly, unavailable, rules };
      await deps.availability.upsert(userId, value);
      return value;
    },
  };
}
