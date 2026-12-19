# PM-creator-app

Creators.app sign-up journey: landing page, sign-in / sign-up modal (email + password or phone + OTP, password reset), profile completion (avatar upload and crop, name, username), and the "Here's your website" setup step that ends at the dashboard. The Next.js web app is backed by an Express + PostgreSQL API.

**Live URL:** `<to be added after deploy>`

## Demo credentials

| Method | Value |
| --- | --- |
| Email sign-in | `aanya@example.com` / `Creator@123` |
| Phone sign-in | `9876543210`, then code `100100` (30 s resend cooldown, 5 codes per hour per number). Other numbers get a random code, printed in the API server log |

The email account is created by the seed script (`npm run db:seed -w api`). The demo phone and code are set in `apps/api/.env` with `OTP_DEMO_PHONE=+919876543210` and `OTP_DEMO_CODE=100100`; signing in with the phone the first time creates its account.

## Run locally

Requirements: Node `^20.19`, `^22.12` or `>=24` (Prisma 7 requirement), PostgreSQL.

1. Copy `apps/api/.env.example` to `apps/api/.env` and fill in `DATABASE_URL` and `OTP_SECRET`.
2. Copy `apps/web/.env.example` to `apps/web/.env.local` (`API_URL=http://localhost:4000`).
3. Install, migrate, seed, start:

```bash
npm install
npm run db:migrate -w api
npm run db:seed -w api
npm run dev
```

The web app is on http://localhost:3000 and the API on http://localhost:4000.

OTP codes and password-reset links are not sent anywhere: they are printed in the API server log (the terminal running `npm run dev`).

## Tests

```bash
npm test -w api        # API unit and integration tests (Vitest + Supertest)
npm run e2e -w web     # sign-up journey in Chromium (Playwright); wait a minute between back-to-back runs, the API login rate limit (10/min) can otherwise return 429
```

The two suites use different databases:

- **API tests** use a separate test database that is wiped (all tables truncated) on every run, so never point them at the dev database. Create an empty database `purplemerit_db_test`, copy `apps/api/.env.test.example` to `apps/api/.env.test` (set the password and `OTP_SECRET`), then migrate it (do not seed it):

```bash
npm run test:db -w api
npm test -w api
```

- **E2E tests** use the dev database (`apps/api/.env`), which must be migrated and seeded with the demo users above. Playwright starts the API and web dev servers if they are not already running. The first time, run `npx playwright install chromium`.

## Architecture

- `apps/api` is a layered modular monolith: each feature module (`auth`, `profile`, `site`, `me`) goes route, then controller, then service, then repository. Services are built by factory functions that take repositories, so tests can pass fakes.
- `packages/shared` holds the zod schemas, error codes, phone formatting and site theme ids, used by both the web app and the API.
- The web app rewrites `/api/*` to the API (Next.js rewrite), so the session cookie is first-party. `src/proxy.ts` guards `/onboarding/*`.
- Sessions are random tokens stored hashed in PostgreSQL and sent in an httpOnly `pm_session` cookie (30 days).
- Prisma 7 with PostgreSQL; Turborepo runs lint, typecheck and build across the workspaces.
