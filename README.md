# CreatorApp

A platform for creators to keep every call and shoot in one place. An AI assistant is planned.

**Live URL:** https://pm-creator-app.vercel.app

- **Front-end:** Next.js 16, React 19, TypeScript, Tailwind CSS, HeroUI (React Aria)
- **Back-end:** Node.js, Express 5, TypeScript
- **Database:** PostgreSQL 18 (plain SQL through `pg`)
- **Shared:** zod schemas used by both the web app and the API
- **Hosting:** Vercel (web and API as two projects), Neon Postgres

## Demo credentials

| Method | Value |
| --- | --- |
| Email sign-in | `ananya@example.com` / `Creator@123` |

This opens the demo account (Ananya Kapoor, `ananya`), created by the seed script (`npm run db:seed -w api`).

Phone codes and forgot password are switched off for now, in `apps/api/src/modules/auth/index.ts`.

**Bookings demo:** Figma has no fan-side booking page, so each account gets demo bookings (Figma's people and prices) the first time it opens /bookings, with real dates relative to that moment: Kabir's call starts about 15 minutes later, so the join window, the live call and the call alerts can be seen. The demo is added once and then keeps your changes. The "Reset demo" button on the Calls page adds fresh bookings. Bookings start on the "Get started" screen until availability is saved once.

## Run locally

Requirements: Node `^20.19`, `^22.12` or `>=24`, PostgreSQL 18 (ids use its built-in `uuidv7()`).

The web app is on http://localhost:3000 and the API on http://localhost:4000.

## Tests

```bash
npm test -w api        # API unit and integration tests (Vitest + Supertest)
npm run e2e -w web     # sign-up journey and bookings flow in Chromium (Playwright)
```

## Deployment

Both apps are deployed on Vercel from this repo, as two projects, with a Neon Postgres database created from Vercel's Storage tab.

| | API project | Web project |
| --- | --- | --- |
| Root Directory | `apps/api` | `apps/web` |
| Framework Preset | Express | Next.js |
| Build Command | `cd ../.. && npm run build -w @creatorapp/shared && npm run build -w @creatorapp/ai && npm run db:deploy -w api` | `cd ../.. && npm run build -w @creatorapp/shared && npm run build -w web` |
| Environment variables | `DATABASE_URL`, `DATABASE_URL_UNPOOLED` (added by the Neon integration), `OTP_SECRET`, `WEB_ORIGIN` (the web URL), `OTP_DEMO_PHONE`, `OTP_DEMO_CODE` | `API_URL` (the API project's URL) |

- The API build applies any new migrations (`db:deploy`) before the function is built. The demo account is seeded once, by running `db/seed.ts` locally against Neon's `DATABASE_URL_UNPOOLED`.
- Both build commands call npm directly instead of Turborepo, because Turborepo hides environment variables that `turbo.json` doesn't declare, such as `API_URL`.
- `NODE_ENV` is not set by hand: Vercel runs functions in production mode, and setting it at build time would skip the dev dependencies the build needs.

## Architecture

- `apps/api` is a layered modular monolith: one folder per feature (`auth`, `profile`, `site`, `me`, `bookings`, `availability`), each going route (URL, reads the request, sends the answer), then service (the rules), then repository (the SQL). Small features skip the service. Everything is plain functions; tests run against a real test database.
- `packages/shared` holds the zod schemas, error codes, phone formatting and site theme ids, used by both the web app and the API.
- The web app rewrites `/api/*` to the API (Next.js rewrite), so the session cookie is first-party. `src/proxy.ts` sends visitors without a session from `/onboarding/*` and `/bookings/*` back to the landing page.
- Sessions are random tokens stored hashed in PostgreSQL and sent in an httpOnly `creatorapp_session` cookie (30 days).
- Plain SQL on PostgreSQL through `pg`: the schema is numbered `.sql` files in `apps/api/db/migrations`, applied by `apps/api/db/migrate.ts` (tracked in `schema_migrations`); repositories are the only code that runs SQL, always with `$1` parameters.
- Bookings live in one `bookings` table whose `status` moves pending → accepted / declined → cancelled; availability is one row per creator with the weekly hours and days off as JSON.
- Turborepo runs lint, typecheck and build across the workspaces locally.
