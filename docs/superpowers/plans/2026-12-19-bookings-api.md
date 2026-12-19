# Bookings API + Plain PostgreSQL Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 7 mocked Bookings / Availability calls with a real API on plain PostgreSQL, move the whole existing API off Prisma, and remove everything Figma doesn't show (invented rule options, fake calendar).

**Architecture:** Express modular monolith in `apps/api`, one folder per feature (`modules/bookings/`, `modules/availability/` next to `auth/`, `profile/`, `site/`, `me/`), each with route → controller → service → repository files. Repositories are the only code that runs SQL, through one `pg` Pool with `$1` parameters. The schema lives in numbered `.sql` files run by a small migrate script. Shared types and zod schemas live in `packages/shared`.

**Tech Stack:** Express 5, TypeScript (ESM, `nodenext`), `pg` 8 + `@types/pg`, PostgreSQL 18 (`uuidv7()`), zod 4, tsx, Vitest + Supertest, Next.js 16 web app with moment, Playwright, Turborepo.

**Spec:** `docs/superpowers/specs/2026-12-19-bookings-api-design.md`. Read it first; § numbers below refer to it.

## Global Constraints

- **Verification rule (the user's, overrides TDD):** after each task run **lint + typecheck only** (`npm run lint` at the repo root runs eslint for web and `tsc --noEmit` for api / shared). Tests are written and run in Task 9, at the end.
- **Commits:** only if the user has okayed per-task commits; otherwise leave changes for the user. Commit by path. Message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Only Figma's values:** no invented options, limits, copy or screens. Rules are exactly `breakMin 15`, `noticeHours 24`, `bookAheadDays 30`. Time zone `"Asia/Kolkata"` only. Decline message ≤ 300. No other limits.
- **SQL:** every value as a `$n` parameter; never build SQL by joining strings. Columns snake_case, TypeScript camelCase; repositories map between them.
- **IDs:** `UUID PRIMARY KEY DEFAULT uuidv7()` (PostgreSQL 18). Timestamps `TIMESTAMPTZ`.
- **Request expiry (Figma C5 note):** a pending request expires at `min(requested_at + 48h, starts_at − 2h)`.
- **Demo refresh:** bookings re-seeded when `bookings_seeded_at` is NULL or older than **2 hours**.
- **Demo times** are wall-clock times in Asia/Kolkata (UTC+05:30, no daylight saving), never server-local time.
- **Error body:** `{ "error": { "code", "message" } }`. New code: `BOOKING_STATUS_CONFLICT` (409).
- **Local databases:** `purplemerit_db` (dev) and `purplemerit_db_test` (tests). **Ask the user before dropping them** (Task 2).
- **Never commit secrets:** `.env` / `.env.test` stay gitignored.

## Review Focus

1. **Two requests load the overview at the same moment** (BookingsHome and CallAlerts both call `GET /api/bookings` on first visit): demo bookings must be seeded once, not twice. Test in Task 9 (integration: "parallel first loads seed once").
2. **A request that expired while the page was open** (the reviewer clicks Accept after the 2h-before-call cutoff): `409 BOOKING_STATUS_CONFLICT`, and the next overview no longer lists it. Test in Task 9 (unit: "accepting an expired request is a conflict").
3. **Server in UTC near midnight IST** (e.g. 19:00 UTC = 00:30 IST next day): demo dates and the "Travelling" block must use the IST date, not the UTC date. Test in Task 9 (unit: "seed uses the IST calendar day at 19:00 UTC").
4. **Another creator's booking id** (a guessed or reused UUID): 404, never 403 and never a change. Test in Task 9 (integration: "another creator's booking is 404").
5. **Registration flows after the Prisma removal**: email taken (409), username taken (409), avatar upload and serve, OTP attempts. Same responses as before. Test in Task 9 (integration suites rewritten on `pg`, one per existing route file).

---

## File map

```
apps/api/
  db/migrations/001_init.sql          NEW  today's 6 tables in plain SQL + set_updated_at() trigger
  db/migrations/002_bookings.sql      NEW  enums, bookings, availability, users.bookings_seeded_at (spec §8, verbatim)
  db/migrate.ts                       NEW  runs pending .sql files, records them in schema_migrations
  db/seed.ts                          NEW  demo account (replaces prisma/seed.ts)
  src/db/pool.ts                      NEW  Pool, query(), withTransaction(), Queryable
  src/lib/istTime.ts                  NEW  Asia/Kolkata date helpers
  src/modules/{users,profile,site,me}/*.repository.ts, auth/{session,otp,password-reset}/*.repository.ts   REWRITE to SQL
  src/modules/bookings/               NEW  routes, controller, service, repository, demoBookings.ts
  src/modules/availability/           NEW  routes, controller, service, repository, defaultAvailability.ts
  src/middleware/validate.ts          MODIFY  add params
  src/modules/index.ts                MODIFY  mount the two routers
  DELETE: prisma/, prisma.config.ts, src/db/prisma.ts, src/generated/, test/integration/*, test/helpers/db.ts
packages/shared/src/bookings.ts, availability.ts   NEW (moved from apps/web)
apps/web/src/api/bookingsApi.ts       REWRITE bodies
apps/web/src/constants/bookings.ts    NEW (replaces bookingsDemo.ts)
```

---

### Task 1: Cleanup

**Files:**
- Delete: `apps/web/public/icons/{BookOpen,Calendar,ChartBar,ChatCircleDots,Handshake,House,Images,Lightning,Wallet}.svg`, `apps/web/public/Intro_Hero_dashboard.png`, `.superpowers/sdd/` (untracked)
- Modify: `TODO.md` (gitignored)

- [ ] **Step 1:** Confirm nothing imports the files: `grep -rn "icons/\(BookOpen\|Calendar\|ChartBar\|ChatCircleDots\|Handshake\|House\|Images\|Lightning\|Wallet\)\|Intro_Hero" apps/web/src` → no output.
- [ ] **Step 2:** Delete them with `git rm` (tracked) and `rm -rf .superpowers/sdd` (untracked).
- [ ] **Step 3:** In TODO.md remove the finished "API phase: PLUGS to connect" table and the "Free approach" list (all done in the registration branch).
- [ ] **Step 4:** `npm run lint` → passes.
- [ ] **Step 5: Commit** (if okayed): message `remove unused icons, hero png and leftover notes`.

---

### Task 2: Plain PostgreSQL foundation (Prisma removed)

**Files:**
- Create: `apps/api/db/migrations/001_init.sql`, `apps/api/db/migrations/002_bookings.sql`, `apps/api/db/migrate.ts`, `apps/api/db/seed.ts`, `apps/api/src/db/pool.ts`
- Modify: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/.gitignore`, `package-lock.json`
- Delete: `apps/api/prisma/`, `apps/api/prisma.config.ts`, `apps/api/src/db/prisma.ts`, `apps/api/src/generated/`, `apps/api/test/integration/` (6 files), `apps/api/test/helpers/db.ts`

**Interfaces:**
- Produces (`src/db/pool.ts`):
  - `export const pool: pg.Pool` (from `env.DATABASE_URL`)
  - `export type Queryable = Pick<pg.PoolClient, "query">`
  - `export async function query<T extends pg.QueryResultRow>(text: string, params?: unknown[], db?: Queryable): Promise<T[]>` (returns `rows`)
  - `export async function withTransaction<T>(fn: (client: pg.PoolClient) => Promise<T>): Promise<T>` (BEGIN / COMMIT, ROLLBACK on throw, always release)
  - `export const UNIQUE_VIOLATION = "23505"`

- [ ] **Step 1: `001_init.sql`.** Same tables, columns, unique indexes, `sessions_user_id_idx`, `otp_codes(phone, created_at)` index, cascading FKs and the `users_email_or_phone` CHECK as `prisma/migrations/20261218074848_init/migration.sql` (read it before deleting), with these changes: id / user_id columns `UUID` (`otp_codes.phone` stays TEXT), ids `DEFAULT uuidv7()`, all timestamps `TIMESTAMPTZ`, `created_at` / `updated_at` `DEFAULT now()`, no quoted identifiers. Add:
  ```sql
  CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
  BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql;
  ```
  and a `BEFORE UPDATE … FOR EACH ROW EXECUTE FUNCTION set_updated_at()` trigger on `users`, `avatars`, `sites`.
- [ ] **Step 2: `002_bookings.sql`.** Copy spec §8 verbatim, plus the same `set_updated_at` trigger on `availability`.
- [ ] **Step 3: `db/migrate.ts`.** Connects with `process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL` (its own `pg.Client`, not `src/db/pool.ts`, so it doesn't need the full app env). Creates `schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())` if missing, reads `db/migrations/*.sql` sorted by name, and runs each unapplied file plus its `INSERT INTO schema_migrations` in one transaction. Logs `applied <name>` / `up to date`. Exits 1 on error.
- [ ] **Step 4: `src/db/pool.ts`** per the Interfaces block.
- [ ] **Step 5: `db/seed.ts`.** The same as `prisma/seed.ts` (read it before deleting): upsert `aanya@example.com` / `Creator@123` (argon2 via `hashPassword`), Aanya Kapoor, username `aanya`, `profile_completed_at = now()`, and the avatar from `../../web/public/site_avatar.jpg`. Use `INSERT … ON CONFLICT (email) DO UPDATE … RETURNING id` and `INSERT … ON CONFLICT (user_id) DO UPDATE` through `withTransaction`. End with `pool.end()`.
- [ ] **Step 6: package + config.** In `apps/api/package.json`: remove `prisma`, `@prisma/client`, `@prisma/adapter-pg` and the `postinstall` script; add `pg` (^8) and `@types/pg` (dev). Scripts: `"db:migrate": "tsx --env-file=.env db/migrate.ts"`, `"db:deploy": "tsx db/migrate.ts"` (production, env from Vercel), `"db:seed": "tsx --env-file=.env db/seed.ts"`, `"test:db": "tsx --env-file=.env.test db/migrate.ts"`. Drop `dotenv-cli` and `dotenv` if nothing else imports them (`grep -rn "dotenv" apps/api --include=*.ts`). `tsconfig.json` include → `["src", "db", "test", "vitest.config.ts"]`. Remove the `src/generated/` line from `apps/api/.gitignore`. Run `npm install`.
- [ ] **Step 7: Delete** the Prisma files and the Prisma-based tests listed above.
- [ ] **Step 8: Recreate the local databases. Ask the user first:** "Drop and recreate purplemerit_db and purplemerit_db_test (demo data only)?" With a yes, using `C:/Program Files/PostgreSQL/18/bin/psql` as the `postgres` user: `DROP DATABASE … WITH (FORCE); CREATE DATABASE …;` for both, then `npm run db:migrate -w api`, `npm run test:db -w api`, `npm run db:seed -w api`.
  Expected: `applied 001_init.sql`, `applied 002_bookings.sql` (twice), then `Seeded aanya@example.com`.
- [ ] **Step 9:** `npm run lint`. Expected: errors only in the 7 repositories that still import Prisma (fixed in Task 3). Nothing else.
- [ ] **Step 10: Commit** (if okayed, together with Task 3 so the tree typechecks): message `replace Prisma with plain SQL migrations and pg`.

---

### Task 3: Rewrite the registration repositories in SQL

**Files:**
- Modify: `apps/api/src/modules/users/users.repository.ts`, `auth/session/session.repository.ts`, `auth/otp/otp.repository.ts`, `auth/password-reset/passwordReset.repository.ts`, `profile/profile.repository.ts`, `site/site.repository.ts`, `me/me.repository.ts`

**Interfaces:**
- Consumes: `query`, `withTransaction`, `UNIQUE_VIOLATION` from Task 2.
- Produces: the **same exported types and objects** each file has today (`UsersRepository`, `SessionRepository`, `OtpRepository` + `OtpRecord`, `PasswordResetRepository`, `ProfileRepository` + `StoredAvatar`, `SiteRepository`, `MeRepository`). Services, controllers and `test/helpers/fakes.ts` must compile unchanged.
- `UserRecord` becomes a hand-written type with today's fields: `{ id: string; email: string | null; phone: string | null; passwordHash: string | null; firstName: string | null; lastName: string | null; username: string | null; profileCompletedAt: Date | null; siteCompletedAt: Date | null; createdAt: Date; updatedAt: Date }`.

- [ ] **Step 1:** Rewrite each method as one SQL statement with an explicit column list aliased to camelCase (`SELECT id, password_hash AS "passwordHash", …`), so rows already match the types. Notes:
  - `users.createWithEmail` and `profile.saveProfile`: catch `error.code === UNIQUE_VIOLATION` → the same `AppError`s as today (`409 EMAIL_TAKEN`; `409 USERNAME_TAKEN` with `PROFILE_MESSAGES.usernameTaken`).
  - `profile.usernamesTaken`: `WHERE username = ANY($1::text[]) AND id <> $2`.
  - `profile.upsertAvatar`: `INSERT … ON CONFLICT (user_id) DO UPDATE SET mime, bytes, size RETURNING updated_at`. On conflict the trigger sets `updated_at`. On insert the default does.
  - `otp.latest`: `ORDER BY created_at DESC LIMIT 1`. `incrementAttempts`: `SET attempts = attempts + 1`.
  - `site.upsert`: `withTransaction` running the `sites` upsert and `UPDATE users SET site_completed_at = $2`.
  - `me.findMe`: one query, `users LEFT JOIN avatars LEFT JOIN sites`, mapped to today's `MeRecord`.
- [ ] **Step 2:** `npm run lint` → passes with no errors. `grep -rni prisma apps/api/src apps/api/db apps/api/test` → no output.
- [ ] **Step 3: Commit** (with Task 2, if okayed).

---

### Task 4: Shared bookings and availability contracts

**Files:**
- Create: `packages/shared/src/bookings.ts`, `packages/shared/src/availability.ts`
- Modify: `packages/shared/src/index.ts`, `packages/shared/src/errors.ts`, every web file that imports `@/types/bookings`, `@/schemas/bookings` or `@/schemas/availability` (list: `grep -rln "types/bookings\|schemas/bookings\|schemas/availability" apps/web/src`)
- Delete: `apps/web/src/types/bookings.ts`, `apps/web/src/schemas/bookings.ts`, `apps/web/src/schemas/availability.ts`

**Interfaces:**
- Produces (`bookings.ts`): every type now in `apps/web/src/types/bookings.ts` for bookings (`CallMode`, `Booker`, `CallPerson`, `CallRequest`, `UpcomingCall`, `DeclineReason`, `DeclineInput`, `BookingStats`, `BookingsOverview`), unchanged; `DECLINE_MESSAGE_MAX = 300`; `declineFormSchema` (unchanged) and `type DeclineFormValues`; `bookingIdParamsSchema = z.object({ id: z.uuid() })`; `REQUEST_TTL_HOURS = 48`; `REQUEST_CUTOFF_HOURS = 2`; `requestExpiresAt(requestedAt: string | Date, startsAt: string | Date): Date` returning the earlier of `requestedAt + 48h` and `startsAt − 2h`.
- Produces (`availability.ts`): the availability types (`TimeOfDay`, `TimeRange`, `WeeklyHours`, `Weekday`, `UnavailableDays`, `BookingRules`, `Availability`), unchanged; `TIME_ZONE = "Asia/Kolkata"`; `BOOKING_RULES = { breakMin: 15, noticeHours: 24, bookAheadDays: 30 } as const`; `newTimeRangeSchema(dayRanges)` and `unavailableDaysSchema` (moved unchanged); and `availabilitySchema` for `PUT /api/availability`:
  - `timeZone: z.literal(TIME_ZONE)`
  - `weekly`: object with keys `"0"`–`"6"`, each an array of `{ start, end }` (`HH:mm`). Refine per day: `end > start`, and no two ranges overlap or touch (sort by start; each `start > previous end`).
  - `unavailable`: array of `{ id: z.string().min(1), from: isoDate, to: isoDate, note: z.string().trim() }` with `to >= from`.
  - `rules`: `z.object({ breakMin: z.literal(15), noticeHours: z.literal(24), bookAheadDays: z.literal(30) })`.
- `errors.ts`: add `"BOOKING_STATUS_CONFLICT"` to `ERROR_CODES`.

- [ ] **Step 1:** Write both files and export them from `index.ts`.
- [ ] **Step 2:** Point the web imports at `@purplemerit/shared` and delete the three web files. Replace `RECOMMENDED_RULES` uses with `BOOKING_RULES`.
- [ ] **Step 3:** `npm run build -w @purplemerit/shared && npm run lint` → passes.
- [ ] **Step 4: Commit** (if okayed): message `move bookings and availability contracts to shared`.

---

### Task 5: Availability module (API)

**Files:**
- Create: `apps/api/src/lib/istTime.ts`, `apps/api/src/modules/availability/{availability.routes,availability.controller,availability.service,availability.repository,defaultAvailability}.ts`
- Modify: `apps/api/src/modules/index.ts`

**Interfaces:**
- Produces (`lib/istTime.ts`, IST = UTC+05:30 fixed):
  - `istDateString(at: Date, addDays?: number): string`: the `YYYY-MM-DD` of `at` in IST, plus `addDays`
  - `istWallClock(at: Date, addDays: number, time: string): Date`: the instant that is `time` (`HH:mm`) IST on that IST day
  - `istMonthLabel(at: Date, monthsAgo: number): string`: `"Aug 2026"` (English short month, IST)
- Produces (repository):
  ```ts
  export type StoredAvailability = { timeZone: string; weekly: WeeklyHours; unavailable: UnavailableDays[] };
  export type AvailabilityRepository = {
    find(userId: string): Promise<StoredAvailability | null>;
    exists(userId: string): Promise<boolean>;
    upsert(userId: string, value: StoredAvailability): Promise<void>;
  };
  export const availabilityRepository: AvailabilityRepository;
  ```
- Produces (`defaultAvailability.ts`): `buildDefaultAvailability(now: Date): Availability`, with Figma C5's weekly hours exactly as in today's `buildDemoAvailability` (`apps/web/src/constants/bookingsDemo.ts`), `unavailable: [{ id: "off-travelling", from: istDateString(now, 10), to: istDateString(now, 13), note: "Travelling" }]`, `timeZone: TIME_ZONE`, `rules: { ...BOOKING_RULES }`.
- Produces (service): `createAvailabilityService(deps: { availability: AvailabilityRepository; now: () => Date })` → `{ get(userId: string): Promise<Availability>; save(userId: string, value: Availability): Promise<Availability> }`. `get` returns the stored row plus `BOOKING_RULES`, or `buildDefaultAvailability(now())` when there's no row (not saved). `save` upserts `{ timeZone, weekly, unavailable }` and returns the saved value with `BOOKING_RULES`.
- Routes: `GET /availability`, `PUT /availability` with `validate({ body: availabilitySchema })`. Both `requireAuth`.

- [ ] **Step 1:** Write `istTime.ts`, the repository (JSONB columns are passed as `JSON.stringify(value)` with `$n::jsonb`), `defaultAvailability.ts`, the service, the controller (same factory style as `site.controller.ts`) and the routes (same wiring as `site.routes.ts`). Mount `availabilityRouter` in `modules/index.ts`.
- [ ] **Step 2:** `npm run lint` → passes.
- [ ] **Step 3: Commit** (if okayed): message `add availability API`.

---

### Task 6: Bookings module (API)

**Files:**
- Create: `apps/api/src/modules/bookings/{bookings.routes,bookings.controller,bookings.service,bookings.repository,demoBookings}.ts`
- Modify: `apps/api/src/middleware/validate.ts`, `apps/api/src/modules/index.ts`

**Interfaces:**
- Consumes: `AvailabilityRepository.exists` (Task 5), `istWallClock`, `istMonthLabel` (Task 5), `requestExpiresAt`, `bookingIdParamsSchema`, `declineFormSchema` and the bookings types (Task 4), `withTransaction` (Task 2).
- `validate.ts`: add `params?: ZodType`, with the parsed result in `res.locals.params` (same pattern as `query`).
- Produces (repository):
  ```ts
  export type BookingStatus = "pending" | "accepted" | "declined" | "cancelled";
  export type BookingRow = {
    id: string; booker: Booker; personName: string; personHandle: string; personAvatarUrl: string | null;
    history: string; fanSince: string; mode: CallMode; durationMin: number; price: number;
    startsAt: Date; requestedAt: Date; message: string; fullMessage: string;
    otherRequestsForSlot: number; status: BookingStatus;
  };
  export type NewBooking = Omit<BookingRow, "id" | "status">;
  export type BookingsRepository = {
    listOpen(creatorId: string): Promise<BookingRow[]>;                      // status pending or accepted, ORDER BY starts_at
    find(creatorId: string, id: string): Promise<BookingRow | null>;          // scoped by creator_id
    move(creatorId: string, id: string, from: BookingStatus, to: BookingStatus,
         decline: DeclineInput | null, at: Date): Promise<boolean>;            // UPDATE … WHERE status = from; sets decline_* (NULLs when decline is null) and status_changed_at; true if a row changed
    cancelUpcoming(creatorId: string, now: Date): Promise<void>;               // accepted AND starts_at + duration_min * interval '1 minute' > now → cancelled
    seedIfStale(creatorId: string, now: Date, demo: DemoBookings): Promise<void>;
  };
  export type DemoBookings = { pending: NewBooking[]; accepted: NewBooking[] };
  ```
  `seedIfStale`, in one `withTransaction`: `UPDATE users SET bookings_seeded_at = $2 WHERE id = $1 AND (bookings_seeded_at IS NULL OR bookings_seeded_at < $2 - interval '2 hours') RETURNING id`. Only if a row comes back: `DELETE FROM bookings WHERE creator_id = $1`, then insert `demo.pending` with status `pending` and `demo.accepted` with status `accepted`.
- Produces (`demoBookings.ts`): `buildDemoBookings(now: Date): DemoBookings`, the 5 people from today's `buildDemoOverview` with the same names, handles, history, messages, modes, durations and prices. Requests (status pending): Priya `istWallClock(now, 3, "16:00")`, requested `now − 26h`, `otherRequestsForSlot 1`, fanSince `"Fan since " + istMonthLabel(now, 2)`; Rohan `istWallClock(now, 4, "11:00")`, requested `now − 8h`, fanSince 7 months ago. Upcoming (status accepted): Kabir at the next 5-minute mark ≥ 15 min after `now` (seconds zeroed); Ananya `(2, "18:00")`; Meera `(5, "12:00")`. Upcoming rows use `history` / `fanSince` / `message` / `fullMessage` = `""`, `requestedAt = now`.
  Also `DEMO_STATS: BookingStats` and `DEMO_AI_BRANDS = ["Zomato", "Lenskart"]`, values copied from today's mock.
- Produces (service): `createBookingsService(deps: { bookings: BookingsRepository; availability: Pick<AvailabilityRepository, "exists">; now: () => Date; log?: (message: string) => void })` → `{ overview(userId): Promise<BookingsOverview>; accept(userId, id): Promise<BookingsOverview>; decline(userId, id, input: DeclineInput): Promise<BookingsOverview>; undoDecline(userId, id): Promise<BookingsOverview>; cancelUpcoming(userId): Promise<BookingsOverview> }`.
  - `overview`: `seedIfStale(userId, now, buildDemoBookings(now))`, then `listOpen`. `requests` = pending with `requestExpiresAt(requestedAt, startsAt) > now`, mapped to `CallRequest`. `upcoming` = accepted with `startsAt + durationMin > now`, mapped to `UpcomingCall`. `isSetUp = await availability.exists(userId)`, `stats: DEMO_STATS`, `aiAgentBrands: DEMO_AI_BRANDS`. Dates in the response are ISO strings.
  - Status moves (spec §7 diagram): `find` → `404 NOT_FOUND` if null. Wrong current status, or a pending request already past `requestExpiresAt` (accept / decline only) → `409 BOOKING_STATUS_CONFLICT`. `move(...)` returning false → 409. `decline` logs `decline <id>: <reason> | sendBookingLink=<bool> | <message>`. Each returns `overview(userId)`.
- Routes: `GET /bookings`, `POST /bookings/cancel-upcoming`, `POST /bookings/:id/accept`, `POST /bookings/:id/decline` (`validate({ params: bookingIdParamsSchema, body: declineFormSchema })`), `POST /bookings/:id/undo-decline`. The `:id` routes validate params. All `requireAuth`.

- [ ] **Step 1:** Update `validate.ts`, then write the repository, `demoBookings.ts`, service, controller and routes. Mount `bookingsRouter` in `modules/index.ts`.
- [ ] **Step 2:** `npm run lint` → passes.
- [ ] **Step 3: Commit** (if okayed): message `add bookings API with demo seeding`.

---

### Task 7: Wire the web app

**Files:**
- Modify: `apps/web/src/lib/apiRequest.ts`, `apps/web/src/api/bookingsApi.ts`, `apps/web/src/hooks/useNow.ts`, `apps/web/src/features/availability/components/UnavailableDaysModal.tsx`, `apps/web/src/features/availability/components/AvailabilitySettings.tsx`, `apps/web/src/lib/callTime.ts`, the files importing `@/constants/bookingsDemo`
- Create: `apps/web/src/constants/bookings.ts`
- Delete: `apps/web/src/constants/bookingsDemo.ts`

- [ ] **Step 1:** `apiRequest`: add `"PUT"` to `method`.
- [ ] **Step 2:** `bookingsApi.ts`: keep the 7 exported signatures. Each body becomes an `apiRequest` call to the endpoint in spec §7 (`declineRequest` sends `input` as `json`, `saveAvailability` uses `PUT` with the availability as `json`). Remove the sessionStorage state, `wait` and the file-header PLUG note.
- [ ] **Step 3:** Real clock: `useNow` uses `moment()`. `UnavailableDaysModal` takes today from `moment()`. `callTime.ts` uses shared `requestExpiresAt` instead of its own 48h / 2h constants.
- [ ] **Step 4:** `constants/bookings.ts` holds `BOOKING_LINK_DOMAIN` and `initialOf`, moved unchanged. Repoint their imports and delete `bookingsDemo.ts`.
- [ ] **Step 5:** Booking rules (C5), per Figma: delete the `RULES` option lists. Each rule row shows its label and Figma's value text (`"15 min"`, `"24 hours"`, `"30 days ahead"`, built from `BOOKING_RULES`) in the same select box with its caret. It doesn't open (no menu, no `onChange`), with the same look as now. "Reset to recommended" keeps its look but has no action. `draft.rules` is always `BOOKING_RULES`.
- [ ] **Step 6:** `grep -rn "demoNow\|DEMO_TODAY\|sessionStorage.*bookings\|RECOMMENDED_RULES" apps/web/src` → no output. `npm run lint` → passes.
- [ ] **Step 7: Commit** (if okayed): message `connect bookings screens to the API`.

---

### Task 8: Docs and notes

**Files:**
- Modify: `README.md`, `INTERVIEW_PREP.md` (gitignored), `docs/superpowers/specs/2026-12-18-registration-api-design.md`, `scenarios_missed.md` (gitignored), `TODO.md` (gitignored)

- [ ] **Step 1: README:** requirements (Node per `package.json` engines, PostgreSQL 18 for `uuidv7()`); setup (`npm run db:migrate -w api`, `npm run db:seed -w api`, `npm run test:db -w api`); the architecture line "plain SQL with `pg`, migrations in `apps/api/db/migrations`"; bookings demo note (fresh demo bookings on first visit, refreshed after 2 hours); production migrate command `npm run db:deploy -w api`.
- [ ] **Step 2: INTERVIEW_PREP.md:** rewrite the answers that describe Prisma (sections 1, 5, 6, 7, 9: layers table, "Why PostgreSQL and Prisma?", P2002, client per instance, `prisma migrate deploy`, generate on postinstall, uuid v7 generation) for plain SQL: `23505`, one Pool per instance, `db/migrate.ts` + `schema_migrations`, `uuidv7()` in Postgres 18.
- [ ] **Step 3:** At the top of the registration design doc add: `> Note (2026-12-19): data access moved from Prisma to plain SQL with pg. See 2026-12-19-bookings-api-design.md §11.`
- [ ] **Step 4: scenarios_missed.md:** "Booking rule options" → decided (Figma's values only, selects inactive). "Demo timing" → real dates, seeded on first visit, refreshed after 2h. "C27 greys out Oct 5–11" → reword for real dates. **TODO.md:** replace the Bookings PLUGS table with "connected to the API (2026-12-19)".
- [ ] **Step 5: Commit** (if okayed): `README.md` and the registration spec only (the others are gitignored). Message `document plain SQL setup and bookings API`.

---

### Task 9: Tests and final checks (the agreed "at the end" step)

**Files:**
- Create: `apps/api/test/helpers/db.ts` (on `pg`), `apps/api/test/unit/bookings.service.test.ts`, `apps/api/test/unit/availability.service.test.ts`, `apps/api/test/unit/istTime.test.ts`, `apps/api/test/integration/{auth,otp,profile,site,me,errors,bookings,availability}.routes.test.ts`, `apps/web/e2e/bookings.spec.ts`
- Modify: `apps/api/test/helpers/fakes.ts` (add `createFakeBookings()`, `createFakeAvailability()`)

**Interfaces:**
- `test/helpers/db.ts`: `resetDb(): Promise<void>` runs `TRUNCATE users, sessions, otp_codes, password_resets, avatars, sites, bookings, availability CASCADE`. `closeDb(): Promise<void>` runs `pool.end()`.

- [ ] **Step 1: Unit tests** (fixed clock `createClock`, fakes):
  - `istTime`: "seed uses the IST calendar day at 19:00 UTC" (`istDateString(new Date("2026-12-19T19:00:00Z"))` → `"2026-12-20"`); `istWallClock(new Date("2026-12-19T10:00:00Z"), 3, "16:00").toISOString()` → `"2026-12-22T10:30:00.000Z"`.
  - `bookings.service`: overview lists 2 requests and 3 upcoming after the first seed; "accepting an expired request is a conflict" (advance the clock past `startsAt − 2h` → rejects with `BOOKING_STATUS_CONFLICT`, and overview omits it); accept → request leaves `requests` and joins `upcoming`; decline then undo restores it; undo on a pending booking → 409; accepting a declined booking → 409; unknown id → 404; cancelUpcoming empties `upcoming`; an ended call drops out of `upcoming`; `isSetUp` follows `availability.exists`; Kabir starts on a 5-minute mark ≥ 15 min after now.
  - `availability.service`: `get` before setup returns Figma's hours with Travelling at days +10..+13 and `BOOKING_RULES`; `save` then `get` returns the saved hours.
  - `availabilitySchema`: rejects touching ranges (`10:00–13:00` + `13:00–15:00`), `end <= start`, `to < from`, `breakMin: 10`, `timeZone: "UTC"`; accepts the default availability.
- [ ] **Step 2: Integration tests** (Supertest + `purplemerit_db_test`, `resetDb` before each): rewrite the 6 registration suites on the `pg` helper with the same cases as the deleted Prisma versions (`git show HEAD:apps/api/test/integration/<file>`). Add `bookings.routes.test.ts`: 401 without a session; "parallel first loads seed once" (`Promise.all` of two `GET /api/bookings` → 5 rows in `bookings`); accept / decline / undo / cancel-upcoming success; "another creator's booking is 404"; a bad `:id` → 400; 409 on an invalid move; re-seed after the stored `bookings_seeded_at` is set 3 hours back. Add `availability.routes.test.ts`: defaults before setup with `isSetUp` false; PUT then GET round-trips and `isSetUp` becomes true; PUT with `breakMin: 10` → 400.
- [ ] **Step 3:** `npm run test -w api` → all pass.
- [ ] **Step 4: Playwright** `bookings.spec.ts`: new email sign-up → 3f → 3g → /bookings shows C0 → Availability → Save → C1 with 2 requests and Kabir "Starts in" → accept Priya → decline Rohan (C36) → Undo (C32) → Cancel all (C49) → Upcoming empty. Also check the rule selects show "15 min", "24 hours", "30 days ahead" and open no menu. Run `npx playwright test` in `apps/web` → passes (with the existing `signup.spec.ts`).
- [ ] **Step 5: Icon check:** for each icon on the bookings and availability screens, compare it with the icon Figma uses at that spot in `apps/Assignment.fig` (decode in the scratchpad, never inside the repo). List any mismatch for the user; change nothing without their OK.
- [ ] **Step 6:** `npm run lint && npm run build` at the root → passes.
- [ ] **Step 7: Commit** (if okayed): message `add bookings and plain SQL tests`.

Deploy is not part of this plan (the user's rule: deploy is the last step, done separately). When it happens, the API build command becomes `npm run db:deploy -w api`, and the Neon database must be PostgreSQL 18.
