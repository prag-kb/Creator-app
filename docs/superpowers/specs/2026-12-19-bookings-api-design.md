# Bookings API design (branch `api/bookings`)

Date: 2026-12-19. Status: **draft, waiting for approval.** The user's decisions are in section 4.

## 1. Intent

The Bookings and Availability screens (C0–C51, C5–C42) run on mocks: the browser builds demo bookings and keeps
them in `sessionStorage`. This branch gives them a real API and database, following the registration API
(`2026-12-18-registration-api-design.md`). The 7 mocked functions in `apps/web/src/api/bookingsApi.ts` already
use the real endpoints' input and output shapes, so the screens stay as they are; only those function bodies,
the demo clock and some imports change.

In the same branch the **whole API moves from Prisma to plain PostgreSQL**: hand-written `.sql` migration files and
SQL queries through the `pg` driver. Prisma is removed completely.

Why: the assessment is judged on the live URL. A reviewer with only the URL must be able to sign up and see
every bookings state: C0 → Availability → C1, accept / decline / undo, cancel all, the join window, the live call
and the call alerts. The assignment is about replicating Figma, so nothing is added that Figma doesn't show.

## 2. Goals, non-goals, anti-goals

**Goals**
- The 7 bookings and availability calls are stored per creator in Postgres.
- The APIs are small and easy to explain: one table for bookings, one row for availability, a handful of endpoints.
- Every query is plain, visible SQL; the schema lives in numbered `.sql` files.
- Validation rules live once, in `packages/shared`, and run on both client and server.
- Every new creator gets fresh demo bookings, with real dates, so the time-based states can be seen.

**Non-goals**
- A fan-side booking page or payments (Figma has neither; bookings are demo data).
- Sending messages to fans (decline note, booking link): stored and logged by the server, not delivered.
- Undesigned features that stay inactive: Brands tab, Past calls, Pricing, the lobby / call screen, the time-zone picker.
- Dev-only "jump to state" controls (still "later", in TODO.md).
- Changing any registration behaviour while moving it off Prisma (same endpoints, same responses).

**Anti-goals** (a failure even if the endpoints "work")
- Values, limits, options or copy that Figma doesn't show.
- Validation rules that differ between client and server.
- Demo data that goes stale, so a returning reviewer sees only ended calls.
- SQL built by joining strings (every value goes in as a `$1` parameter).

## 3. Constraints

Same as registration: Turborepo monorepo, Express in `apps/api`, local PostgreSQL 18, Vercel only for deploy (last
step), build only what Figma shows, lint + typecheck after each step, tests and visual checks at the end.

## 4. Decisions (user, 2026-12-19)

1. **Real calendar dates.** The fake "Mon Oct 5 2026" clock (`demoNow`, `DEMO_TODAY`) is removed. Demo bookings are
   created relative to the moment the creator first opens /bookings (Kabir's call starts 15 minutes later), as the
   mock does today, but on today's date.
2. **Storage: one `bookings` table with a `status` column, and one `availability` row per creator that keeps the
   weekly hours and days off as JSON.**
3. **Plain PostgreSQL, no Prisma**, for the whole API: `.sql` migration files, the `pg` driver, SQL in the
   repositories. All Prisma code, config, packages and the Prisma-based tests are deleted.
4. **Modules are feature folders**: `modules/bookings/` and `modules/availability/`, each with its own files, as
   `auth/`, `profile/` and `site/` are today. No app-wide `routes/`, `controllers/` or `services/` folders.
5. **APIs kept simple and readable**: action URLs that say what they do (`/accept`, `/decline`), and every
   bookings action returns the same overview the page already renders.
6. **Demo data refreshes after 2 hours.**
7. **No made-up limits** (range counts, note length). **Booking rules stay as built in the UI phase** (user, after a first
   attempt to remove them): dropdowns with the recommended values (15 min, 24 hours, 30 days ahead) plus the UI phase's
   other choices, and a working "Reset to recommended". The API accepts exactly those choices and stores them.
8. **Undo brings the request back exactly as it was**, even if its response deadline passed in the meantime.
9. **UUID ids are validated at the route** (malformed → 400), with a safety net for any missed one.

## 5. Approaches considered

### Storage

| Approach | Trade-off | Decision |
|---|---|---|
| **A. One `bookings` table with `status`; one `availability` row with JSON** | Least code; each action is one status change; availability is saved and read as a whole, which JSON matches | **Chosen** |
| B. Same `bookings` table; availability split into tables (ranges per weekday, days off) | Typical normalised SQL, but every save deletes and re-inserts rows in a transaction, for data that's never queried piece by piece | Rejected |
| C. Separate `requests` and `calls` tables, moving a row on accept | Undo means moving it back; history is lost when rows move | Rejected |

**Why this approach (the user's reasons):**
- **A booking is one thing that changes state.** A fan's request and the call it becomes are the same booking at
  different moments: `pending → accepted` (Accept), `pending → declined` (Decline), `declined → pending` (Undo),
  `accepted → cancelled` (Cancel all). With one table, each button is a single `UPDATE … SET status`, and nothing
  is copied or deleted, so the history stays and Undo is trivial.
- **Availability is one document.** The screen loads the whole page and "Save availability" sends the whole page
  back. Nothing ever asks "which creators are free on Tuesday at 3 PM". Storing it as one row with JSON columns
  means a save is a single upsert, with no child rows to keep in sync.
- **JSON doesn't mean unchecked.** The same zod schema validates the JSON in the browser and on the server before it
  is stored, so bad shapes never reach the database.
- **Easy to change later.** If a public booking page needs to search free slots, the weekly hours can move into
  their own table then, touching only the availability repository.

### Database access

| Approach | Trade-off | Decision |
|---|---|---|
| **Plain SQL with `pg`, hand-written migration files, for the whole API** | Every query visible; no generated client or build step; more typing of row types by hand | **Chosen** |
| Plain SQL for bookings only, Prisma for registration | Less rewriting now; two database tools and two owners of the schema | Rejected |
| Keep Prisma | Already working; hides the SQL the user wants to show | Rejected |

**Why plain PostgreSQL (the user's reasons):** the SQL is the design. Tables, constraints, indexes and every query
are readable as written, with no generated client, no `postinstall` step and no ORM behaviour to explain. The
repository layer already isolates database code, so the change stays inside the repositories.

### API style

| Approach | Trade-off | Decision |
|---|---|---|
| **Action URLs** (`POST /bookings/:id/accept`) | Reads like the buttons; one endpoint per action | **Chosen** |
| One `PATCH /bookings/:id { status }` | Fewer routes, but the rules (which moves are allowed, what decline needs) hide inside one handler | Rejected |

## 6. Folder layout

```
apps/api/
  db/
    migrations/
      001_init.sql            users, avatars, sites, sessions, otp_codes, password_resets (today's tables)
      002_bookings.sql        bookings, availability, users.bookings_seeded_at
    migrate.ts                runs pending migration files in order
    seed.ts                   demo account (aanya@example.com); TypeScript because it hashes the password and reads the avatar file
  src/
    db/pool.ts                one pg Pool; query() and withTransaction() helpers
    modules/
      bookings/
        bookings.routes.ts        paths, requireAuth, validate(schema)
        bookings.controller.ts    reads req, calls the service, sends JSON
        bookings.service.ts       rules: allowed status moves, expiry, overview, demo refresh
        bookings.repository.ts    the only SQL for bookings
        demoBookings.ts           Figma's demo people, relative to "now" (moved from apps/web)
      availability/
        availability.routes.ts
        availability.controller.ts
        availability.service.ts   defaults before setup, save
        availability.repository.ts
        defaultAvailability.ts    Figma C5's hours and the "Travelling" days off
      auth/ profile/ site/ me/ users/   unchanged, except each repository now runs SQL
packages/shared/src/
  bookings.ts                 types + decline schema (moved from apps/web)
  availability.ts             types + schemas + recommended rules and dropdown choices (moved from apps/web)
```

Same layering inside each folder: route → controller → service → repository. Services get their repositories and
`now()` passed in, so unit tests use fakes and a fixed clock.

## 7. Endpoints

All need a session cookie (401 `UNAUTHENTICATED` otherwise). All JSON.

| # | Screen | Method + path | Body | Success |
|---|---|---|---|---|
| 1 | C0 / C1, alerts | `GET /api/bookings` | none | 200 `BookingsOverview` |
| 2 | C1 "Accept" | `POST /api/bookings/:id/accept` | none | 200 `BookingsOverview` |
| 3 | C36 "Decline" | `POST /api/bookings/:id/decline` | `{ reason, message, sendBookingLink }` | 200 `BookingsOverview` |
| 4 | C32 "Undo" | `POST /api/bookings/:id/undo-decline` | none | 200 `BookingsOverview` |
| 5 | C49 "Cancel all" | `POST /api/bookings/cancel-upcoming` | none | 200 `BookingsOverview` |
| 6 | C5 | `GET /api/availability` | none | 200 `Availability` |
| 7 | C40 "Save" | `PUT /api/availability` | `Availability` | 200 `Availability` |

**Errors:** `400 VALIDATION_FAILED` (bad body, or an id that isn't a UUID), `404 NOT_FOUND` (no such booking for this creator; another
creator's booking also returns 404, never 403, so ids can't be probed), `409 BOOKING_STATUS_CONFLICT` (the move isn't
allowed from the current status, e.g. accepting a declined or expired request; added to `ERROR_CODES` in shared). The
web shows nothing for these, as today (no Figma frame; already listed in `scenarios_missed.md`).

**Allowed status moves:**

```
pending ──accept──▶ accepted ──cancel-upcoming──▶ cancelled
   │  ▲
decline undo-decline
   ▼  │
 declined
```

**`BookingsOverview`** (unchanged from `types/bookings.ts`):
- `isSetUp`: true once the creator has an `availability` row (the first save).
- `requests`: `pending` bookings that haven't expired, soonest first. Figma (C5 note): "unanswered requests expire
  after 48h or 2h before the call", whichever is first; the UI already uses this rule (`lib/callTime.ts`). A request
  brought back by Undo is exempt (it has a `status_changed_at`): it shows again exactly as before Decline.
- `upcoming`: `accepted` bookings that haven't ended (`starts_at + duration > now`), soonest first.
- `stats`, `aiAgentBrands`: fixed demo numbers from the service (section 9).

**`GET /api/availability` before setup** returns the defaults (Figma C5's hours, the "Travelling" block 10–13
days from today, the recommended rules) without saving them. The first `PUT` stores them and switches /bookings from
C0 to C1.

## 8. Data model (`002_bookings.sql`)

```sql
CREATE TYPE booking_status AS ENUM ('pending', 'accepted', 'declined', 'cancelled');
CREATE TYPE call_mode      AS ENUM ('video', 'voice');
CREATE TYPE booker         AS ENUM ('fan', 'brand');

CREATE TABLE bookings (
  id                      UUID PRIMARY KEY DEFAULT uuidv7(),
  creator_id              UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booker                  booker NOT NULL,
  person_name             TEXT NOT NULL,          -- fans aren't users, so their details live on the booking
  person_handle           TEXT NOT NULL,
  person_avatar_url       TEXT,
  history                 TEXT NOT NULL,          -- "First-time booking"
  fan_since               TEXT NOT NULL,          -- "Fan since Aug 2026"
  mode                    call_mode NOT NULL,
  duration_min            INTEGER NOT NULL,
  price                   INTEGER NOT NULL,       -- rupees
  starts_at               TIMESTAMPTZ NOT NULL,
  requested_at            TIMESTAMPTZ NOT NULL,
  message                 TEXT NOT NULL,
  full_message            TEXT NOT NULL,
  other_requests_for_slot INTEGER NOT NULL DEFAULT 0,
  status                  booking_status NOT NULL DEFAULT 'pending',
  decline_reason          TEXT,
  decline_message         TEXT,
  send_booking_link       BOOLEAN,
  status_changed_at       TIMESTAMPTZ,
  created_at              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX bookings_creator_status_starts ON bookings (creator_id, status, starts_at);

CREATE TABLE availability (
  user_id     UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  time_zone   TEXT NOT NULL,
  weekly      JSONB NOT NULL,   -- { "0": [], "1": [{ "start": "10:00", "end": "13:00" }], … }
  unavailable JSONB NOT NULL,   -- [{ "id", "from", "to", "note" }]
  break_min       INTEGER NOT NULL,   -- booking rules: three fixed numbers, so plain columns
  notice_hours    INTEGER NOT NULL,
  book_ahead_days INTEGER NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE users ADD COLUMN bookings_seeded_at TIMESTAMPTZ;
```

Rules are columns, not JSON, because they're three fixed numbers; only the two variable-length lists are JSON.

## 9. Demo data

- **When:** `GET /api/bookings` seeds the creator's demo bookings when `bookings_seeded_at` is empty **or older than
  2 hours** (user's decision). A refresh deletes the creator's bookings and inserts a fresh set, so a reviewer who
  comes back later (including the seeded `aanya@example.com` account) sees live states again. Someone still on the
  page when the 2 hours pass loses their accepts / declines on the next load.
- **What:** today's mock set, moved to `demoBookings.ts`. Requests: Priya (video, in 3 days 16:00, "1 other request for
  this time"), Rohan (voice, in 4 days 11:00). Upcoming: Kabir (next 5-minute mark ≥ 15 min from now), Ananya (in 2 days
  18:00), Meera (in 5 days 12:00). `fan_since` is relative ("Fan since" the month 2 and 7 months ago).
- **Time zone:** wall-clock times ("16:00") are in the creator's zone, `Asia/Kolkata` (the only zone Figma shows), not
  the server's. Vercel runs in UTC, so the seed must not use server-local time.
- **No double seed:** the page and the call alerts load the overview at the same time. The seed runs in one
  transaction that first does `UPDATE users SET bookings_seeded_at = now() WHERE id = $1 AND (bookings_seeded_at IS
  NULL OR bookings_seeded_at < now() - interval '2 hours')`. Only the request that updates a row inserts; the other
  waits on the row lock, then reads the seeded data.
- **Stats and AI banner:** the fixed demo numbers from today's mock (1000 audio calls, ₹24,300 this month, Zomato
  and Lenskart…), returned by the service, not stored. Figma's cards with our demo values (decision from the UI phase).
- **Undo** works whenever the booking is `declined` (the toast is the only way to reach it, and it shows for 6s),
  clears the decline fields, and brings the request back exactly as it was (exempt from expiry, see §7).
- **Decline** stores the reason, note and booking-link choice on the row and logs them (nothing is sent to the fan).

## 10. Validation (packages/shared)

Moved from `apps/web` so client and server share them: `types/bookings.ts`, `schemas/bookings.ts`,
`schemas/availability.ts`, plus the rule constants. Every rule below comes from a Figma screen or the UI as built:

| Rule | From Figma |
|---|---|
| `timeZone` is `"Asia/Kolkata"` | The only zone shown, "Asia/Kolkata (IST)" |
| Times are `HH:mm`; a range ends after it starts; ranges in a day don't overlap or touch | C25 time list: "Times already in your hours are greyed out" |
| Days off: `from` / `to` are dates, `to >= from`; note optional | C27 range picker, "Note for yourself (optional)" |
| Each rule is one of its dropdown choices: break 5/10/15/30 min, notice 2/12/24/48 h, book ahead 7/14/30/60/90 days (recommended 15 / 24 / 30) | C5 "Booking rules" (Figma shows the recommended values; the other choices are the UI phase's, kept by the user) |
| Decline: a reason, message ≤ 300, booking-link checkbox | C36, "0 / 300" |
| Booking `:id` and avatar `:userId` are UUIDs | (technical; malformed → 400 before any query) |

No other limits. The existing `express.json({ limit: "100kb" })` already caps any request body.

## 11. Moving the API to plain PostgreSQL

- **Migrations** are plain `.sql` files run in name order by `db/migrate.ts`, which records each one in a
  `schema_migrations (name, applied_at)` table and runs each file in its own transaction. Production runs it in the
  API's Vercel build step, using the direct (unpooled) URL as today.
- **`001_init.sql`** recreates today's 6 tables, now with `UUID` ids (`DEFAULT uuidv7()`, built into PostgreSQL 18;
  the Neon database must be created on Postgres 18) and `TIMESTAMPTZ` columns. `updated_at` is kept current by one
  `set_updated_at()` trigger, which replaces Prisma's `@updatedAt`.
- **Queries:** every repository uses `query(sql, params)` from `src/db/pool.ts`, with `$1` placeholders only, and maps
  snake_case rows to the camelCase types the services already use. Multi-step writes use `withTransaction()`.
- **Bad UUIDs:** routes validate `:id` / `:userId` with zod first. As a safety net the error handler maps Postgres
  `22P02` (a value it can't read as the column type) to `400 VALIDATION_FAILED` instead of a 500.
- **Unique violations:** Postgres error code `23505` replaces Prisma's `P2002` in the users and profile repositories
  (email taken, username taken); behaviour is unchanged.
- **Local databases:** `purplemerit` and `purplemerit_test` hold Prisma's tables and `_prisma_migrations`. They're
  dropped and recreated, then migrated and seeded. They contain only demo data; the builder confirms with the user before dropping.
- **Removed:** `prisma/` (schema, migrations, old seed), `prisma.config.ts`, `src/db/prisma.ts`, `src/generated/`, the
  `prisma`, `@prisma/client` and `@prisma/adapter-pg` packages, the `postinstall` script, the `src/generated/` line in
  `.gitignore`, and the Prisma entries in `tsconfig.json`. **Added:** `pg`, `@types/pg`.
- **Scripts:** `db:migrate` (run migrations), `db:seed`, `test:db` (migrate the test database).
- **Tests deleted now:** the 6 integration tests and `test/helpers/db.ts` (they reset the database through Prisma).
  The unit tests use in-memory fakes and stay.
- **Docs:** README (requirements, setup, architecture line), INTERVIEW_PREP.md (Prisma answers rewritten for plain SQL), and a note at the top of the
  registration design doc that data access has moved to plain SQL.

## 12. Frontend changes (the only ones)

- `api/bookingsApi.ts`: mock bodies → `apiRequest(...)` calls; `sessionStorage` state removed.
- Fake calendar removed: `useNow` and `UnavailableDaysModal` use the real clock; `demoNow`, `DEMO_TODAY`,
  `KABIR_STARTS_AFTER_MIN` and the seed builders leave `constants/bookingsDemo.ts`. What stays (`BOOKING_LINK_DOMAIN`,
  `initialOf`) moves to `constants/bookings.ts`.
- Imports of the moved types and schemas point to `@purplemerit/shared`.

## 13. Cleanup (part of this branch)

- Delete the 9 duplicate icons in `apps/web/public/icons/` (BookOpen, Calendar, ChartBar, ChatCircleDots, Handshake,
  House, Images, Lightning, Wallet). Checked: they render pixel-identical to the root copies the app uses.
- Delete `apps/web/public/Intro_Hero_dashboard.png` (unused; the hero is HTML/CSS).
- Delete `.superpowers/sdd/` (leftover review files from the registration build; untracked).
- Everything Prisma (section 11).
- TODO.md: remove the finished registration rows. scenarios_missed.md: demo timing and C27 "today" → real dates.
- Final check, with the tests at the end: every icon on the bookings screens is the one Figma uses there.

## 14. Testing (at the end, per the agreed workflow)

- Unit (Vitest, fake repositories, fixed clock): allowed status moves and 409s; request expiry; requests / upcoming
  filtering; seed times in Asia/Kolkata; refresh after 2h; availability defaults before setup; schema edge cases
  (overlapping ranges, `to < from`, a rule value that isn't a dropdown choice); undo after the deadline passed.
- Integration (Supertest + `purplemerit_test`, new helper on `pg`): every endpoint, registration and bookings, for
  success and each error code; another creator's booking → 404; two parallel `GET /api/bookings` seed once.
- Playwright: new sign-up → C0 → Availability → Save → C1 → accept, decline, undo, cancel all.

## 15. Left to the builder

The time-zone maths (a small helper with IST's fixed +05:30 is enough, as India has no daylight saving), the server
log wording for decline messages, row-type naming in the repositories, and file names inside each module folder.
