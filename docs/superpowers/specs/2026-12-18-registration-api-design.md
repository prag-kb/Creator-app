# Registration API design (branch `api/create_registration`)

> Note (2026-12-19): data access moved from Prisma to plain SQL with pg. See 2026-12-19-bookings-api-design.md §11.

Date: 2026-12-18. Status: **draft, waiting for approval.** The user's decisions are in section 11.

## 1. Intent

Replace the 10 mocked API calls behind the sign-up journey (3a → 3g) with a real backend, so that an
account, its profile, avatar and site theme are actually stored, and every signed-in screen works
for a real user. The frontend was built against mocks that already have the real endpoints' shapes,
so the screens stay as they are; only the `api/` function bodies (and the 3g data source) change.

## 2. Goals, non-goals, anti-goals

**Goals**
- Every screen from 3a to 3g talks to a real API and database.
- Validation rules live once, in `packages/shared`, and run on both client and server.
- Free to run: no paid SMS, email or storage services.
- Secure defaults: hashed passwords and tokens, httpOnly session cookie, rate limits, server-side upload checks.

**Non-goals**
- Google / Apple sign-in (buttons stay inert).
- Real SMS or email delivery (codes and links go to the server log).
- Bookings / dashboard APIs.
- New screens or copy that Figma doesn't show.

**Anti-goals** (a failure even if the endpoints "work")
- Validation rules that differ between client and server.
- A session cookie that browsers drop in production (cross-site).
- Any UI change beyond swapping mock bodies, the 3g data source and the route guard.

## 3. Constraints

- Monorepo: Turborepo + npm workspaces (`apps/*`, `packages/*`). Node 24 locally.
- Web: Next.js 16 (this version differs from older docs: read `node_modules/next/dist/docs/` before
  touching config, rewrites or the proxy/middleware file).
- PostgreSQL 18 is installed locally (Windows service `postgresql-x64-18`, pgAdmin available). No Docker.
- No new accounts: deploy uses only the user's existing Vercel account. Docker comes later, for local runs.
- Both apps get deployed; the user shares the deployed URL with the company, so the demo must work for a
  reviewer who has only the URL and the README.
- Build only what Figma shows; anything else is recorded in `scenarios_missed.md`.
- Verification: lint + typecheck after each step; tests and visual checks at the end.

## 4. Approaches considered

| Approach | Trade-off | Decision |
|---|---|---|
| **Express API in `apps/api`, layered (route → controller → service → repository), feature modules** | One more app to run and deploy; clean separation and testable services | **Chosen** (user agreed) |
| Next.js Route Handlers inside `apps/web` | One deploy, less setup; backend mixed into the UI app | Rejected: TODO.md already planned a separate Express API |
| NestJS | Same layering built-in; heavy boilerplate for ~13 endpoints | Rejected |

Scope agreed with the user: **the whole sign-up journey, 3a to 3g**, in this branch.

## 5. Architecture

Layered architecture (Controller → Service → Repository) as a modular monolith.

```
apps/api/
  prisma/schema.prisma
  src/
    app.ts                 Express app (no listen(), so Supertest can import it)
    server.ts              listen()
    config/env.ts          env vars validated with zod at startup (crash early if missing)
    db/prisma.ts           Prisma client
    lib/                   AppError, crypto (random tokens, hashes), session cookie helpers
    middleware/            validate(schema), requireAuth, rate limits, upload, errorHandler
    modules/
      auth/                lookup, register, login, logout, OTP, password reset, sessions
      profile/             username check, avatar upload + serve, save profile
      site/                save theme
      me/                  current user + onboarding state
        <x>.routes.ts  <x>.controller.ts  <x>.service.ts  <x>.repository.ts
packages/shared/
  src/ auth.schema.ts  profile.schema.ts  site.ts  errors.ts  phone.ts  index.ts
```

- **Route**: path, method, `validate(schema)`, `requireAuth`, rate limit.
- **Controller**: reads `req`, calls one service function, sets cookie / status, sends JSON.
- **Service**: business rules; knows nothing about Express or SQL.
- **Repository**: the only code that calls Prisma.

**Same origin.** The web app forwards `/api/*` to the API with a Next.js rewrite (`API_URL` env var).
The browser only talks to the web origin, so the session cookie is first-party in production and no
CORS setup is needed. Locally: web on :3000, API on :4000, `npm run dev` starts both through Turborepo.

**Route guard.** `/onboarding/*` now needs a session (every 3f / 3g call requires one). A Next.js
proxy/middleware redirects to `/` when the `pm_session` cookie is missing. (Cookie presence only; the API
still checks validity on every call.)

## 6. Shared package (`packages/shared`)

Moved from `apps/web`: both `zSchema.ts` files (auth + onboarding), `AUTH_MESSAGES`, `PROFILE_MESSAGES`,
limits (password 8–16, username 3–30, names ≤ 50, avatar ≤ 5MB PNG/JPG).
New:
- `site.ts`: the site colour and font **ids** (`purple | charcoal | orange | red`, `geist | figtree | dm-sans | urbanist`)
  and the theme schema. The `next/font` loading stays in `apps/web/siteTheme.ts`, which imports the ids.
- `phone.ts`: `toE164("+91 98765 43210") → "+919876543210"` and `toDisplay()` for the reverse.
- `errors.ts`: the error code union (section 8), so the web can branch on codes with type safety.

Consumed as TypeScript source (`"exports": "./src/index.ts"`); the web app adds it to `transpilePackages`.
The avatar `File` schema stays client-only; the server checks the uploaded bytes instead.

## 7. Endpoints

All JSON unless noted. 🔒 = needs a session cookie (401 `UNAUTHENTICATED` otherwise).

| # | Screen | Method + path | Request | Success | Errors |
|---|---|---|---|---|---|
| 1 | 3a | `POST /api/auth/lookup` | `{ email }` | 200 `{ email, exists }` | 400, 429 |
| 2 | 3c | `POST /api/auth/register` | `{ email, password }` | 201 `{ user }` + cookie | 409 `EMAIL_TAKEN`, 400, 429 |
| 3 | 3b | `POST /api/auth/login` | `{ email, password }` | 200 `{ user }` + cookie | 401 `INCORRECT_PASSWORD`, 429 |
| 4 | 3a-phone, 3e resend | `POST /api/auth/otp/send` | `{ phone }` (any accepted format) | 200 `{ target }` (display format), plus `devCode` when not production | 429 `OTP_COOLDOWN`, 400 |
| 5 | 3e | `POST /api/auth/otp/verify` | `{ phone, code }` | 200 `{ user }` + cookie (creates the account on first verify) | 400 `OTP_MISMATCH` / `OTP_EXPIRED` / `OTP_TOO_MANY_ATTEMPTS` |
| 6 | 3b-r1, 3b-r2 resend | `POST /api/auth/password/forgot` | `{ email }` | 200 `{ email }` (always, account or not) | 429 |
| 7 | (none) | `POST /api/auth/logout` | none | 204, cookie cleared | none |
| 8 | 3g, guard | `GET /api/me` 🔒 | none | 200 `{ user, profile, site }` | 401 |
| 9 | 3f | `GET /api/username/check?u=&first=&last=` 🔒 | query | 200 `{ username, available, suggestions }` | 400 |
| 10 | 3f "Save Photo" | `POST /api/profile/avatar` 🔒 | multipart, field `avatar` | 200 `{ avatarUrl }` | 413 `AVATAR_TOO_LARGE`, 415 `AVATAR_WRONG_TYPE` |
| 11 | 3f, 3g preview | `GET /api/avatars/:userId` | none | image bytes, `Cache-Control` + version query | 404 |
| 12 | 3f "Continue" | `PATCH /api/profile` 🔒 | `{ firstName, lastName, username }` | 200 `{ username }` | 409 `USERNAME_TAKEN`, 400 `AVATAR_REQUIRED` |
| 13 | 3g "Complete…" | `PATCH /api/site` 🔒 | `{ colorId, fontId }` | 200 `{ colorId, fontId }` | 400 |

Notes:
- **`user`** in responses: `{ id, email | null, phone | null }`. **`profile`**: `{ firstName, lastName, username, avatarUrl } | null`.
  **`site`**: `{ colorId, fontId } | null`.
- **Login with an unknown email** returns the same `INCORRECT_PASSWORD` as a wrong password (no second enumeration path).
- **Username check** ignores the caller's own current username (re-saving 3f doesn't flag yourself).
  Suggestions use the same rule as today's mock (`first.last`, `first_l`, `itsfirst`), filtered against the table.
- **Avatar URL** is `/api/avatars/<userId>?v=<updatedAt>`, so a new photo busts the browser cache.
- **Logout** has no button in Figma; it's API-only (used in tests and for manual checks).

## 8. Errors

Every error: `{ "error": { "code": "...", "message": "..." } }`. Codes: `VALIDATION_FAILED`, `UNAUTHENTICATED`,
`EMAIL_TAKEN`, `INCORRECT_PASSWORD`, `OTP_MISMATCH`, `OTP_EXPIRED`, `OTP_TOO_MANY_ATTEMPTS`, `OTP_COOLDOWN`,
`RATE_LIMITED`, `USERNAME_TAKEN`, `AVATAR_REQUIRED`, `AVATAR_TOO_LARGE`, `AVATAR_WRONG_TYPE`, `NOT_FOUND`, `INTERNAL`.
A central error handler maps `AppError`, zod errors and Prisma's unique-violation (`P2002`) to these; unknown errors
become `INTERNAL` with no stack trace in the response. The web's `api/` functions throw `Error(code)`, as the mocks do today.

**UI mapping, unchanged from today:** 3b shows Figma's incorrect-password copy on any login failure; 3e shows Figma's
"That code didn't match" for any verify failure (expired / too many attempts have no Figma frame and stay open in
`scenarios_missed.md`); other failures show nothing, as now.

## 9. Data model (PostgreSQL via Prisma)

| Table | Columns | Rules |
|---|---|---|
| `users` | id (uuid), email?, phone?, password_hash?, first_name?, last_name?, username?, profile_completed_at?, site_completed_at?, created_at, updated_at | email unique (stored lower-case), phone unique (E.164), username unique (always lower-case, enforced by the schema), CHECK email or phone present |
| `avatars` | user_id (PK, FK), mime, bytes (bytea), size, updated_at | one per user; a new upload replaces it |
| `sites` | user_id (PK, FK), color_id, font_id, updated_at | |
| `sessions` | id, user_id (FK), token_hash (unique), expires_at, created_at | 30-day lifetime |
| `otp_codes` | id, phone, code_hash, attempts, expires_at, consumed_at?, created_at | newest unconsumed row per phone is the live one |
| `password_resets` | id, user_id (FK), token_hash (unique), expires_at, used_at?, created_at | 30-min expiry |

**Why avatars in Postgres, not on disk:** Vercel Functions have no persistent disk. The crop is at most
600×600 (`cropImage.ts`), roughly 50–300KB, which is fine as `bytea` for a demo. Swapping to S3 / R2 later only
changes the avatar repository.

## 10. Security rules

| Concern | Rule |
|---|---|
| Passwords | argon2id |
| Session token | 32 random bytes, base64url, in cookie `pm_session` (httpOnly, SameSite=Lax, Secure in production, path `/`, 30 days); DB stores SHA-256 of it |
| OTP | 6 digits from `crypto.randomInt`; DB stores HMAC-SHA256 with `OTP_SECRET` (a plain hash of a 6-digit code could be brute-forced offline); 5-min expiry; max 5 wrong attempts per code; 30s resend cooldown per phone (matches the UI timer) |
| Demo OTP | If `OTP_DEMO_CODE` is set (e.g. Figma's `482916`), that code is issued instead of a random one, so reviewers can sign in by phone on the deployed demo. Never set when real SMS is used |
| Dev delivery | OTP and reset link written to the server log; `devCode` in the send response only when `NODE_ENV !== "production"` |
| Reset token | 32 random bytes, SHA-256 stored, 30-min expiry, single use; link = `${WEB_ORIGIN}/reset-password?token=…` |
| Rate limits (`express-rate-limit`, in memory) | lookup / login / register / forgot: 10 per min per IP; OTP send: 5 per hour per phone + cooldown; OTP verify: 10 per min per IP |
| Uploads | `multer` memory storage, 5MB limit; type checked from the file's magic bytes (PNG `89 50 4E 47`, JPEG `FF D8 FF`), not the client's `Content-Type` |
| Headers | `helmet` |
| Input | every body / query validated with the shared zod schema before the controller runs |
| Env | `DATABASE_URL`, `OTP_SECRET`, `WEB_ORIGIN`, `OTP_DEMO_CODE?`, `PORT`, `NODE_ENV`, validated at startup; `.env.example` committed |

## 11. Decisions (user, 2026-12-18)

1. **Database:** the local PostgreSQL 18 for development (`purplemerit`) and tests (`purplemerit_test`).
   Production uses Neon created from the Vercel dashboard (section 14).
2. **Password reset:** "request link" only. The token is created and the link is logged; there is no
   set-new-password endpoint, because Figma has no screen for it.
3. **Deploy:** both apps are deployed in this branch, and the URL is shared with the company.

**Demo data (seed).** `prisma db seed` creates Figma's demo account so a reviewer sees the same states as the
Figma frames: `aanya@example.com` / `Creator@123` (3b), with username `aanya` (3f "username taken"). Phone sign-in
works with `OTP_DEMO_CODE=482916`. The README lists all three.

Known flow gaps that stay as they are (already in `scenarios_missed.md`): a returning user who finished 3f still
lands on 3f; email sign-ups aren't verified; expired / locked OTP shows the mismatch copy.

## 12. Frontend changes (the only ones)

- `authApi.ts`, `onboardingApi.ts`: mock bodies → `fetch("/api/…", { credentials: "same-origin" })` via a small
  `apiRequest()` helper that throws `Error(code)` on a non-2xx response.
- `uploadAvatar` returns `{ avatarUrl }`; `saveProfile` sends names + username only (the photo was uploaded on "Save Photo").
- `useSavedProfile` (sessionStorage) → reads `GET /api/me`; 3g uses `profile.avatarUrl` and `profile.username`.
- Imports of the moved schemas point to `@purplemerit/shared`.
- `next.config.ts`: rewrite `/api/:path*` → `${API_URL}/api/:path*`. New proxy/middleware for the route guard.

## 13. Testing (at the end, per the agreed workflow)

- Vitest unit tests for services with in-memory fake repositories (password rules, OTP expiry / attempts / cooldown,
  username suggestions, enumeration-safe login).
- Supertest integration tests against `app.ts` and the local `purplemerit_test` database (migrated, emptied between
  tests): one test per endpoint for success and each error code.
- Playwright: the full journey 3a → 3c → 3f → 3g, and 3a-phone → 3e (using `devCode`).
- After deploy: the same journey once by hand on the live URLs.

## 14. Deployment

**Only the user's existing Vercel account** (user's decision: no new accounts). Two Vercel projects from the same
GitHub repo, plus a database created from the Vercel dashboard.

| Part | Host (free tier) | Notes |
|---|---|---|
| Web (`apps/web`) | Vercel project 1 | Root directory `apps/web`; env `API_URL` = project 2's URL. The `/api/*` rewrite proxies to it, so the cookie is first-party on the web's domain |
| API (`apps/api`) | Vercel project 2 | Express runs as one Vercel Function (Vercel's zero-config Express support): `app.ts` default-exports the app; `server.ts` (`listen()`) is only for local dev. Build command runs `prisma generate` + `prisma migrate deploy`. Env: `DATABASE_URL`, `OTP_SECRET`, `WEB_ORIGIN`, `OTP_DEMO_CODE=482916`, `NODE_ENV=production` |
| Database | Neon, created from Vercel's **Storage** tab (Marketplace) | Set up and billed through Vercel; it sets `DATABASE_URL` on the API project. Neon makes its account behind the scenes, so there's no separate sign-up. Use the pooled connection string (serverless opens many short connections). Seeded once with the demo data |

What serverless changes compared with a long-running server:
- **No sleeping server:** functions start in about a second on the first request, not about a minute.
- **Request body limit 4.5MB** per function call. The uploaded avatar is the crop (≤ 600×600, normally under 1MB), so
  it fits; the 5MB rule still applies to the original file on the client. A larger upload would get Vercel's 413
  before reaching Express.
- **In-memory rate limits are per instance**, and instances come and go, so the limits are best-effort. The OTP
  rules (cooldown, attempts, expiry) are stored in the database, so they stay reliable.
- **No persistent disk**, so avatars in Postgres (section 9) is required, not just preferred.
- **Client IP:** the `trust proxy` setting is written in `app.ts` but **left commented out** (user's decision), with a
  comment explaining what it does and the trade-off. While commented: rate limits key on the proxy's address, so
  all visitors share one limit (fine for a few reviewers).
- **Accounts:** only Vercel. The user imports the repo twice (root `apps/web`, root `apps/api`), creates the database
  from the Storage tab and pastes the other env values. Secrets are never committed; `.env.example` lists the names.
- **Docker** (user sets it up later): optional `docker-compose.yml` for running Postgres + API + web locally with one
  command. It's for local runs only; it doesn't produce a public URL.
- **Order:** deploy is the **last** step, after everything works and is tested locally.
- **README:** live URL, demo credentials, how to run locally (Postgres, `.env`, migrate, seed, `npm run dev`), architecture summary.

## 15. Left to the builder

Exact package versions (check current Prisma docs: newer versions need `prisma.config.ts` and a driver adapter),
the logger (pino or console), file-level naming inside each module, and the Turborepo task wiring for `apps/api`
and `packages/shared`.
