# PM-creator-app

Creators.app sign-up journey: landing page, sign-in / sign-up modal (email + password or phone + OTP, password reset), profile completion (avatar upload and crop, name, username), the "Here's your website" setup step, and the Bookings dashboard (call requests, upcoming calls, availability). The Next.js web app is backed by an Express + PostgreSQL API.

**Live URL:** https://pm-creator-app.vercel.app

On the live site the demo phone number below is the one to use: no SMS is sent, so codes for other numbers only appear in the API's server log.

## Demo credentials

| Method | Value |
| --- | --- |
| Email sign-in | `ananya@example.com` / `Creator@123` |
| Phone sign-in | `9876543210`, then code `123123` (30 s resend cooldown, 5 codes per hour per number). Other numbers get a random code, printed in the API server log |

Both sign-in methods open the same account (Ananya Kapoor, `ananya`), created by the seed script (`npm run db:seed -w api`). The demo phone and code are set in `apps/api/.env` with `OTP_DEMO_PHONE=+919876543210` and `OTP_DEMO_CODE=123123`.

**Bookings demo:** Figma has no fan-side booking page, so each account gets demo bookings (Figma's people and prices) the first time it opens /bookings, with real dates relative to that moment: Kabir's call starts about 15 minutes later, so the join window, the live call and the call alerts can be seen. The demo is refreshed when it is more than 2 hours old. Bookings start on the "Get started" screen until availability is saved once.

## Run locally

Requirements: Node `^20.19`, `^22.12` or `>=24`, PostgreSQL 18 (ids use its built-in `uuidv7()`).

1. Copy `apps/api/.env.example` to `apps/api/.env` and fill in `DATABASE_URL` and `OTP_SECRET`.
2. Copy `apps/web/.env.example` to `apps/web/.env.local` (`API_URL=http://localhost:4000`).
3. Install, migrate, seed, start:

```bash
npm install
npm run db:migrate -w api   # runs the SQL files in apps/api/db/migrations
npm run db:seed -w api
npm run dev
```

The web app is on http://localhost:3000 and the API on http://localhost:4000.

OTP codes and password-reset links are not sent anywhere: they are printed in the API server log (the terminal running `npm run dev`).

## Tests

```bash
npm test -w api        # API unit and integration tests (Vitest + Supertest)
npm run e2e -w web     # sign-up journey and bookings flow in Chromium (Playwright)
```

The two suites use different databases:

- **API tests** use a separate test database that is wiped (all tables truncated) on every run, so never point them at the dev database. Create an empty database `purplemerit_db_test`, copy `apps/api/.env.test.example` to `apps/api/.env.test` (set the password and `OTP_SECRET`), then migrate it (do not seed it):

```bash
npm run test:db -w api
npm test -w api
```

- **E2E tests**: the API allows 10 sign-in calls per minute per IP, and a full run makes about that many, so if one fails at the email step, wait a minute or run the two files separately (`npx playwright test e2e/signup.spec.ts`, then `e2e/bookings.spec.ts`).
- **E2E tests** use the dev database (`apps/api/.env`), which must be migrated and seeded with the demo users above. Playwright starts the API and web dev servers if they are not already running. The first time, run `npx playwright install chromium`.

## Architecture

- `apps/api` is a layered modular monolith: one folder per feature (`auth`, `profile`, `site`, `me`, `bookings`, `availability`), each going route, then controller, then service, then repository. Services are built by factory functions that take repositories, so tests can pass fakes.
- `packages/shared` holds the zod schemas, error codes, phone formatting and site theme ids, used by both the web app and the API.
- The web app rewrites `/api/*` to the API (Next.js rewrite), so the session cookie is first-party. `src/proxy.ts` guards `/onboarding/*`.
- Sessions are random tokens stored hashed in PostgreSQL and sent in an httpOnly `pm_session` cookie (30 days).
- Plain SQL on PostgreSQL through `pg`: the schema is numbered `.sql` files in `apps/api/db/migrations`, applied by `apps/api/db/migrate.ts` (tracked in `schema_migrations`); repositories are the only code that runs SQL, always with `$1` parameters. Production runs `npm run db:deploy -w api` in the API build.
- Bookings live in one `bookings` table whose `status` moves pending → accepted / declined → cancelled; availability is one row per creator with the weekly hours and days off as JSON.
- Turborepo runs lint, typecheck and build across the workspaces.
