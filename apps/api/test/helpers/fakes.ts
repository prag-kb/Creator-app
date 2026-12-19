import { randomUUID } from "node:crypto";
import type { OtpRecord, OtpRepository } from "../../src/modules/auth/otp/otp.repository.js";
import type { SessionRepository } from "../../src/modules/auth/session/session.repository.js";
import type { UserRecord, UsersRepository } from "../../src/modules/users/users.repository.js";
import { AppError } from "../../src/lib/AppError.js";
import type { ProfileRepository, StoredAvatar } from "../../src/modules/profile/profile.repository.js";
import type { BookingRow, BookingsRepository } from "../../src/modules/bookings/bookings.repository.js";
import type { AvailabilityRepository, StoredAvailability } from "../../src/modules/availability/availability.repository.js";

export type Clock = { current: Date; now: () => Date; advance: (ms: number) => void };

export function createClock(start = new Date("2026-12-18T10:00:00.000Z")): Clock {
  const clock: Clock = {
    current: start,
    now: () => clock.current,
    advance(ms) {
      clock.current = new Date(clock.current.getTime() + ms);
    },
  };
  return clock;
}

function blankUser(partial: Partial<UserRecord>): UserRecord {
  const at = new Date("2026-12-18T10:00:00.000Z");
  return {
    id: randomUUID(),
    email: null,
    phone: null,
    passwordHash: null,
    firstName: null,
    lastName: null,
    username: null,
    profileCompletedAt: null,
    siteCompletedAt: null,
    createdAt: at,
    updatedAt: at,
    ...partial,
  } as UserRecord;
}

export function createFakeUsers(): UsersRepository & { all: UserRecord[] } {
  const all: UserRecord[] = [];
  return {
    all,
    async findById(id) {
      return all.find((u) => u.id === id) ?? null;
    },
    async findByEmail(email) {
      return all.find((u) => u.email === email) ?? null;
    },
    async findByPhone(phone) {
      return all.find((u) => u.phone === phone) ?? null;
    },
    async createWithEmail({ email, passwordHash }) {
      if (all.some((u) => u.email === email)) throw new AppError(409, "EMAIL_TAKEN");
      const user = blankUser({ email, passwordHash });
      all.push(user);
      return user;
    },
    async createWithPhone(phone) {
      const user = blankUser({ phone });
      all.push(user);
      return user;
    },
  };
}

export function createFakeSessions(): SessionRepository & {
  rows: { userId: string; tokenHash: string; expiresAt: Date }[];
} {
  const rows: { userId: string; tokenHash: string; expiresAt: Date }[] = [];
  return {
    rows,
    async create(input) {
      rows.push(input);
    },
    async findActive(tokenHash, now) {
      const row = rows.find((r) => r.tokenHash === tokenHash && r.expiresAt.getTime() > now.getTime());
      return row ? { userId: row.userId } : null;
    },
    async deleteByTokenHash(tokenHash) {
      const index = rows.findIndex((r) => r.tokenHash === tokenHash);
      if (index >= 0) rows.splice(index, 1);
    },
  };
}

export function createFakeOtp(now: () => Date): OtpRepository & { rows: OtpRecord[] } {
  const rows: OtpRecord[] = [];
  return {
    rows,
    async latest(phone) {
      const mine = rows.filter((r) => r.phone === phone);
      return mine.length ? mine[mine.length - 1]! : null;
    },
    async countSince(phone, since) {
      return rows.filter((r) => r.phone === phone && r.createdAt.getTime() >= since.getTime()).length;
    },
    async create({ phone, codeHash, expiresAt }) {
      rows.push({
        id: randomUUID(),
        phone,
        codeHash,
        attempts: 0,
        expiresAt,
        consumedAt: null,
        createdAt: now(),
      });
    },
    async incrementAttempts(id) {
      const row = rows.find((r) => r.id === id);
      if (row) row.attempts += 1;
    },
    async consume(id, at) {
      const row = rows.find((r) => r.id === id);
      if (row) row.consumedAt = at;
    },
  };
}

export function createFakeProfile(): ProfileRepository & {
  usernames: Map<string, string>;
  avatars: Map<string, StoredAvatar>;
} {
  const usernames = new Map<string, string>(); // username -> userId
  const avatars = new Map<string, StoredAvatar>();
  return {
    usernames,
    avatars,
    async usernamesTaken(candidates, exceptUserId) {
      const taken = new Set<string>();
      for (const candidate of candidates) {
        const owner = usernames.get(candidate);
        if (owner && owner !== exceptUserId) taken.add(candidate);
      }
      return taken;
    },
    async upsertAvatar(userId, { mime, bytes }) {
      const updatedAt = new Date();
      avatars.set(userId, { mime, bytes, updatedAt });
      return { updatedAt };
    },
    async getAvatar(userId) {
      return avatars.get(userId) ?? null;
    },
    async hasAvatar(userId) {
      return avatars.has(userId);
    },
    async saveProfile(userId, fields) {
      const owner = usernames.get(fields.username);
      if (owner && owner !== userId) throw new AppError(409, "USERNAME_TAKEN");
      usernames.set(fields.username, userId);
    },
  };
}

export function createFakeBookings(): BookingsRepository & {
  rows: (BookingRow & { creatorId: string })[];
  seededAt: Map<string, Date>;
} {
  const rows: (BookingRow & { creatorId: string })[] = [];
  const seededAt = new Map<string, Date>();
  const TWO_HOURS = 2 * 60 * 60 * 1000;
  return {
    rows,
    seededAt,
    async listOpen(creatorId) {
      return rows
        .filter((r) => r.creatorId === creatorId && (r.status === "pending" || r.status === "accepted"))
        .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
    },
    async find(creatorId, id) {
      return rows.find((r) => r.creatorId === creatorId && r.id === id) ?? null;
    },
    async move(creatorId, id, from, to, _decline, at) {
      const row = rows.find((r) => r.creatorId === creatorId && r.id === id && r.status === from);
      if (!row) return false;
      row.status = to;
      row.statusChangedAt = at;
      return true;
    },
    async cancelUpcoming(creatorId, now) {
      for (const r of rows) {
        if (r.creatorId === creatorId && r.status === "accepted" && r.startsAt.getTime() + r.durationMin * 60_000 > now.getTime()) {
          r.status = "cancelled";
        }
      }
    },
    async seedIfStale(creatorId, now, demo) {
      const last = seededAt.get(creatorId);
      if (last && last.getTime() >= now.getTime() - TWO_HOURS) return;
      seededAt.set(creatorId, now);
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i]!.creatorId === creatorId) rows.splice(i, 1);
      for (const b of demo.pending) rows.push({ ...b, id: randomUUID(), creatorId, status: "pending", statusChangedAt: null });
      for (const b of demo.accepted) rows.push({ ...b, id: randomUUID(), creatorId, status: "accepted", statusChangedAt: null });
    },
  };
}

export function createFakeAvailability(): AvailabilityRepository & { saved: Map<string, StoredAvailability> } {
  const saved = new Map<string, StoredAvailability>();
  return {
    saved,
    async find(userId) {
      return saved.get(userId) ?? null;
    },
    async exists(userId) {
      return saved.has(userId);
    },
    async upsert(userId, value) {
      saved.set(userId, value);
    },
  };
}
