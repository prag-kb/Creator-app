# Registration API Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the 10 mocked API calls behind the sign-up journey (3a → 3g) with a real Express + PostgreSQL backend, wire the web app to it, and deploy both on Vercel.

**Architecture:** Layered modular monolith in `apps/api`: each feature module (`auth`, `profile`, `site`, `me`) has route → controller → service → repository files. Services are built by factory functions that take repositories as parameters, so tests can pass fakes. Validation schemas live in `packages/shared` and run on both the web app and the API. The web app reaches the API through a Next.js rewrite of `/api/*`, so the session cookie is first-party.

**Tech Stack:** Express 5, TypeScript (ESM, `module: nodenext`), Prisma 7 (`prisma-client` generator + `@prisma/adapter-pg`, `prisma.config.ts`), PostgreSQL 18 locally / Neon via the Vercel Marketplace in production, argon2, helmet, express-rate-limit 8, multer 2, cookie-parser, zod 4, tsup (shared package), tsx (API dev), Vitest + Supertest, Playwright, Turborepo.

**Spec:** `docs/superpowers/specs/2026-12-18-registration-api-design.md`. Read it before starting; section numbers below (§) refer to it.

## Global Constraints

- **Verification rule (the user's, overrides TDD):** after each task, run **lint + typecheck only**. Unit, integration and E2E tests are written and run in Tasks 11–12, at the end. No builds or Playwright runs before then.
- **Commits:** commit at the end of a task only if the user has okayed per-task commits; otherwise leave the changes for the user. Commit by path. Message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Build only what Figma shows:** no new UI, copy or screens. API-only behaviour is fine. Anything new and undecided goes in the gitignored `scenarios_missed.md`.
- **Never commit secrets:** `.env` files stay gitignored; `apps/api/.env.example` lists names only.
- Next.js 16 differs from older docs: read `node_modules/next/dist/docs/` before touching `next.config.ts` or `proxy.ts` (the old `middleware.ts` is now `proxy.ts`).
- Prisma 7: read the current Prisma docs for `prisma.config.ts`, the `prisma-client` generator `output`, and the driver adapter before Task 3. Pin `prisma`, `@prisma/client`, `@prisma/adapter-pg` to `^7` (npm `latest` for `prisma` points to an 8.0 RC).
- Limits, copied from the spec: password 8–16 characters with a letter, a number and a symbol; username `^[a-z0-9._]{3,30}$`; first/last name 1–50; avatar PNG/JPG ≤ 5MB (5 × 1024 × 1024 bytes); OTP 6 digits, 5-min expiry, max 5 wrong attempts per code, 30s resend cooldown, max 5 sends per hour per phone; session 30 days; reset token 30 min.
- Cookie `pm_session`: httpOnly, `SameSite=Lax`, `Secure` when `NODE_ENV === "production"`, path `/`, no `Domain`.
- Every error response: `{ "error": { "code": ErrorCode, "message": string } }`, with no stack traces.
- Demo data (seed): `aanya@example.com` / `Creator@123`, username `aanya`; phone sign-in with `OTP_DEMO_CODE=482916`.

## Review Focus

1. **Mixed-case or space-padded email** (`" Aanya@Example.com "`): lookup, register and login must treat it as `aanya@example.com`. Test in Task 11 (`auth.service.test.ts`: "normalises email case and spaces").
2. **Phone typed in different formats** (`9876543210`, `+919876543210`, `+91 98765 43210`): all must reach the same account and the same OTP row. Test in Task 11 (`otp.service.test.ts`: "all accepted phone formats map to one E.164 number").
3. **Re-saving 3f with your own username** (user goes back and presses Continue again): the check must say available and `PATCH /api/profile` must succeed. Test in Task 11 (`profile.service.test.ts`: "own username counts as available").
4. **A file renamed to `.png` that isn't an image:** the server must reject it by its bytes with `415 AVATAR_WRONG_TYPE`. Test in Task 11 (`profile.routes.test.ts`: "rejects a text file named photo.png").
5. **Visiting `/onboarding/profile` with an expired or deleted session cookie:** `proxy.ts` lets it through (the cookie exists), and the first API call returns 401. The page must not crash; calls fail the same way the screens already handle failures. Test in Task 12 (Playwright: "stale cookie on 3f doesn't crash the page").

---

## File map

```
packages/shared/                     NEW. Builds to dist/ with tsup (ESM + .d.ts)
  package.json  tsconfig.json  tsup.config.ts
  src/index.ts                       re-exports everything below
  src/auth.schema.ts                 moved from apps/web/src/features/auth/zSchema.ts
  src/profile.schema.ts              moved from apps/web/src/features/onboarding/zSchema.ts (minus the File field)
  src/site.ts                        site colour + font ids, siteThemeSchema
  src/phone.ts                       toE164, toDisplay
  src/errors.ts                      ERROR_CODES, ErrorCode, ApiErrorBody
  src/api-types.ts                   PublicUser, MeResponse, UsernameCheck, request body schemas

apps/api/                            NEW
  package.json  tsconfig.json  .env.example  prisma.config.ts  vitest.config.ts
  prisma/schema.prisma  prisma/seed.ts  prisma/migrations/…
  src/app.ts                         createApp() + default export (Vercel entry)
  src/server.ts                      local listen() on PORT
  src/config/env.ts                  zod-validated env
  src/db/prisma.ts                   PrismaClient with PrismaPg adapter
  src/lib/AppError.ts  src/lib/crypto.ts  src/lib/sessionCookie.ts  src/lib/clock.ts
  src/middleware/validate.ts  requireAuth.ts  rateLimits.ts  upload.ts  errorHandler.ts  notFound.ts
  src/modules/auth/      users.repository.ts  sessions.repository.ts  otp.repository.ts  passwordResets.repository.ts
                         session.service.ts  auth.service.ts  otp.service.ts  passwordReset.service.ts
                         auth.controller.ts  auth.routes.ts  index.ts (wires real repos into services)
  src/modules/profile/   profile.repository.ts  avatar.ts (magic bytes)  profile.service.ts
                         profile.controller.ts  profile.routes.ts  index.ts
  src/modules/site/      site.repository.ts  site.service.ts  site.controller.ts  site.routes.ts  index.ts
  src/modules/me/        me.service.ts  me.controller.ts  me.routes.ts  index.ts
  test/                  unit/*.test.ts  integration/*.test.ts  helpers/ (fakes, db reset, agent)

apps/web/                            MODIFIED
  package.json                       + "@purplemerit/shared": "*"
  next.config.ts                     + rewrites
  src/proxy.ts                       NEW: route guard
  src/lib/apiRequest.ts              NEW: fetch wrapper
  src/features/auth/zSchema.ts       becomes: export * from "@purplemerit/shared" (auth part)
  src/features/onboarding/zSchema.ts becomes: shared re-exports + client-only avatarField / profileFormSchema
  src/features/auth/api/authApi.ts             mock bodies → apiRequest
  src/features/onboarding/api/onboardingApi.ts mock bodies → apiRequest; + getMe
  src/features/onboarding/hooks/useSavedProfile.ts → replaced by hooks/useMe.ts
  src/features/onboarding/components/WebsiteSetup.tsx   reads useMe()
  src/features/creator-site/siteTheme.ts      ids/types imported from shared
  src/features/creator-site/components/ProfileColumn.tsx  unoptimized for /api/ avatars
  e2e/ (Playwright, Task 12)

root: package.json (workspaces already include packages/*), turbo.json (+ test, dev dependsOn ^build), README.md
```

---

### Task 1: Shared package and moving the schemas

**Files:**
- Create: `packages/shared/{package.json,tsconfig.json,tsup.config.ts}`, `packages/shared/src/{index,auth.schema,profile.schema,site,phone,errors,api-types}.ts`
- Modify: `apps/web/src/features/auth/zSchema.ts`, `apps/web/src/features/onboarding/zSchema.ts`, `apps/web/src/features/creator-site/siteTheme.ts`, `apps/web/package.json`, `turbo.json`

**Interfaces:**
- Produces (all exported from `@purplemerit/shared`):
  - Everything currently in both web `zSchema.ts` files, same names and values (`AUTH_MESSAGES`, `PASSWORD_RULES`, `newPasswordField`, `emailFormSchema`, `loginFormSchema`, `createAccountFormSchema`, `resetRequestFormSchema`, `phoneFormSchema`, `otpFormSchema`, `OTP_LENGTH`, `PHONE_MAX_LENGTH`, `firstErrorMessage`, `NAME_MAX_LENGTH`, `USERNAME_MAX_LENGTH`, `USERNAME_ALLOWED`, `AVATAR_TYPES`, `AVATAR_MAX_BYTES`, `PROFILE_MESSAGES`, and their `…Values` types).
  - `profileFieldsSchema`: `z.object({ firstName, lastName, username })`, the current `profileFormSchema` without `avatar`. Type `ProfileFields`.
  - `SITE_COLOR_IDS = ["purple","charcoal","orange","red"] as const`, `SITE_FONT_IDS = ["geist","figtree","dm-sans","urbanist"] as const`, `SiteColorId`, `SiteFontId`, `siteThemeSchema = z.object({ colorId: z.enum(SITE_COLOR_IDS), fontId: z.enum(SITE_FONT_IDS) })`, `SiteTheme`.
  - `toE164(display: string): string` (`"+91 98765 43210"` → `"+919876543210"`; input is the output of `phoneFormSchema`), `toDisplay(e164: string): string` (reverse).
  - `ERROR_CODES` (the 15 codes in spec §8, as a const array), `type ErrorCode`, `type ApiErrorBody = { error: { code: ErrorCode; message: string } }`.
  - `type PublicUser = { id: string; email: string | null; phone: string | null }`.
  - `type ProfileSummary = { firstName: string; lastName: string; username: string; avatarUrl: string | null }`.
  - `type MeResponse = { user: PublicUser; profile: ProfileSummary | null; site: SiteTheme | null }`.
  - `type UsernameCheck = { username: string; available: boolean; suggestions: string[] }`.
  - Request schemas: `lookupBodySchema = emailFormSchema`, `registerBodySchema = createAccountFormSchema`, `loginBodySchema = loginFormSchema`, `forgotBodySchema = resetRequestFormSchema`, `otpSendBodySchema = phoneFormSchema`, `otpVerifyBodySchema = phoneFormSchema.extend(otpFormSchema.shape)`, `usernameCheckQuerySchema = z.object({ u: z.string(), first: z.string().default(""), last: z.string().default("") })`, `profileBodySchema = profileFieldsSchema`.
- Package: name `@purplemerit/shared`, `"type": "module"`, `exports` → `./dist/index.js` with types `./dist/index.d.ts`; scripts `build: tsup`, `dev: tsup --watch`, `lint: tsc --noEmit`, `typecheck: tsc --noEmit`; dependency `zod` `^4.6.7`.

- [ ] **Step 1:** Create the package and move the schema code into `auth.schema.ts` / `profile.schema.ts` unchanged, except that `profile.schema.ts` drops `avatarField` and `profileFormSchema` (they use `File`, which is client-only) and adds `profileFieldsSchema`.
- [ ] **Step 2:** Add `site.ts`, `phone.ts`, `errors.ts`, `api-types.ts` with the interfaces above.
- [ ] **Step 3:** Turn the web `features/auth/zSchema.ts` into `export * from "@purplemerit/shared";`. Make the web `features/onboarding/zSchema.ts` re-export the shared names and keep `avatarField` and `profileFormSchema = profileFieldsSchema.extend({ avatar: avatarField })` locally. The 9 files that import `../zSchema` stay unchanged.
- [ ] **Step 4:** In `siteTheme.ts`, type `SITE_COLORS` / `SITE_FONTS` ids with `SiteColorId` / `SiteFontId` from shared and re-export `SiteTheme` from shared (the `next/font` loading stays here).
- [ ] **Step 5:** Add `"@purplemerit/shared": "*"` to `apps/web/package.json`. In `turbo.json`, give `dev`, `lint` and `typecheck` `"dependsOn": ["^build"]` and add a `test` task (`"dependsOn": ["^build"]`). Run `npm install` at the root.
- [ ] **Step 6: Verify**
  Run: `npm run build -w @purplemerit/shared && npm run lint -w web && npm run typecheck -w web`
  Expected: `dist/index.js` and `dist/index.d.ts` exist; lint and typecheck exit 0.
- [ ] **Step 7: Commit** (if okayed): `packages/shared apps/web/package.json apps/web/src/features turbo.json package-lock.json` with message `move validation schemas to packages/shared`.

---

### Task 2: API skeleton (app, env, errors, validation)

**Files:**
- Create: `apps/api/{package.json,tsconfig.json,.env.example}`, `src/app.ts`, `src/server.ts`, `src/config/env.ts`, `src/lib/AppError.ts`, `src/lib/clock.ts`, `src/middleware/{validate,errorHandler,notFound}.ts`

**Interfaces:**
- Produces:
  - `env` (from `config/env.ts`): `{ NODE_ENV: "development"|"test"|"production", PORT: number (default 4000), DATABASE_URL: string, OTP_SECRET: string (min 32 chars), WEB_ORIGIN: string (url), OTP_DEMO_CODE?: string (/^\d{6}$/) }`. Parsed with zod at import; on failure, print which variables are missing and `process.exit(1)`.
  - `class AppError extends Error { constructor(public status: number, public code: ErrorCode, message?: string) }`.
  - `now(): Date` in `lib/clock.ts` (services take `now` as a dependency so tests can control time).
  - `validate(schemas: { body?: ZodType; query?: ZodType }): RequestHandler`. Parsed body replaces `req.body`; parsed query goes to `res.locals.query` (Express 5's `req.query` is read-only). A failure throws `AppError(400, "VALIDATION_FAILED", <first issue message>)`.
  - `errorHandler: ErrorRequestHandler`: `AppError` → its status and code; a JSON body parse error → 400 `VALIDATION_FAILED`; `MulterError` `LIMIT_FILE_SIZE` → 413 `AVATAR_TOO_LARGE`; anything else → log it, then 500 `INTERNAL` with message `"Something went wrong."`.
  - `notFound`: 404 `NOT_FOUND`.
  - `createApp(): Express` in `app.ts`: `helmet()`, `express.json({ limit: "100kb" })`, `cookieParser()`, a mount point for the module routers under `/api` (filled in by later tasks), `notFound`, `errorHandler`. Contains the **commented-out** trust-proxy block (text in Task 9). `export default createApp()`.
  - `server.ts`: `createApp().listen(env.PORT)` and logs the URL.
- Package: name `api`, `"type": "module"`, scripts `dev: tsx watch --env-file=.env src/server.ts`, `lint: tsc --noEmit`, `typecheck: tsc --noEmit`, `test: vitest run`; deps `express@^5`, `helmet`, `cookie-parser`, `@purplemerit/shared`; dev deps `tsx`, `typescript`, `@types/express`, `@types/cookie-parser`, `@types/node`. tsconfig: `module`/`moduleResolution` `nodenext`, `strict`, `target` `ES2023` (relative imports use `.js` extensions).
- `.env.example`: `DATABASE_URL=postgresql://postgres:<password>@localhost:5432/purplemerit`, `OTP_SECRET=<at least 32 random characters>`, `WEB_ORIGIN=http://localhost:3000`, `OTP_DEMO_CODE=482916`, `PORT=4000`, `NODE_ENV=development`.

- [ ] **Step 1:** Create the files above.
- [ ] **Step 2:** The user copies `.env.example` to `apps/api/.env` and fills in their local Postgres password (Claude never asks for it in chat). Claude generates `OTP_SECRET` with `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` and the user pastes it in.
- [ ] **Step 3: Verify**
  Run: `npm run typecheck -w api`, then `npm run dev -w api` in the background and `curl -s localhost:4000/api/nope`
  Expected: typecheck exits 0; curl prints `{"error":{"code":"NOT_FOUND",…}}`. Stop the dev server by its task id.
- [ ] **Step 4: Commit** (if okayed): `apps/api` (not `.env`), message `scaffold Express API`.

---

### Task 3: Database schema, migrations and seed

**Files:**
- Create: `apps/api/prisma.config.ts`, `apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`, `apps/api/src/db/prisma.ts`, `apps/api/prisma/migrations/…` (generated)
- Modify: `apps/api/package.json`, `apps/api/.gitignore` (generated client folder)

**Interfaces:**
- Consumes: `env.DATABASE_URL`.
- Produces: `prisma` (a `PrismaClient` built with `new PrismaPg({ connectionString: env.DATABASE_URL })`), exported from `src/db/prisma.ts`. Generated client output: `src/generated/prisma` (gitignored).
- Models (spec §9), Prisma names → table names via `@@map`, columns snake_case via `@map`:
  - `User` → `users`: `id String @id @default(uuid())`, `email String? @unique`, `phone String? @unique`, `passwordHash String?`, `firstName String?`, `lastName String?`, `username String? @unique`, `profileCompletedAt DateTime?`, `siteCompletedAt DateTime?`, `createdAt`, `updatedAt @updatedAt`; relations `avatar Avatar?`, `site Site?`, `sessions Session[]`, `passwordResets PasswordReset[]`.
  - `Avatar` → `avatars`: `userId String @id`, `mime String`, `bytes Bytes`, `size Int`, `updatedAt @updatedAt`; FK cascade on user delete.
  - `Site` → `sites`: `userId String @id`, `colorId String`, `fontId String`, `updatedAt`.
  - `Session` → `sessions`: `id`, `userId`, `tokenHash String @unique`, `expiresAt`, `createdAt`; `@@index([userId])`.
  - `OtpCode` → `otp_codes`: `id`, `phone`, `codeHash`, `attempts Int @default(0)`, `expiresAt`, `consumedAt DateTime?`, `createdAt`; `@@index([phone, createdAt])`.
  - `PasswordReset` → `password_resets`: `id`, `userId`, `tokenHash String @unique`, `expiresAt`, `usedAt DateTime?`, `createdAt`.
- Migration SQL edit (Prisma can't express it): `ALTER TABLE users ADD CONSTRAINT users_email_or_phone CHECK (email IS NOT NULL OR phone IS NOT NULL);`
- Seed (`prisma/seed.ts`, idempotent upsert): user `aanya@example.com`, password hash of `Creator@123`, first name `Aanya`, last name `Kapoor`, username `aanya`, avatar bytes from `apps/web/public/site_avatar.jpg` (mime `image/jpeg`), `profileCompletedAt` set. (Kapoor comes from Figma's suggestion `aanya.kapoor`.)
- Scripts: `db:migrate: prisma migrate dev`, `db:deploy: prisma migrate deploy`, `db:seed: prisma db seed`, `postinstall: prisma generate`. Seed command set in `prisma.config.ts` as `tsx prisma/seed.ts`.
- Env loading: Prisma 7 doesn't load `.env` by itself, so `prisma.config.ts` starts with `import "dotenv/config"` (dev deps `dotenv`, `dotenv-cli`). Variables already set (by `dotenv-cli` or Vercel) win over `.env`.

- [ ] **Step 1:** Create both local databases with `"/c/Program Files/PostgreSQL/18/bin/psql.exe" -U postgres -c "CREATE DATABASE purplemerit;"` and the same for `purplemerit_test`. The user types the password at the prompt; if the prompt can't work in this shell, the user creates them in pgAdmin.
- [ ] **Step 2:** Write `prisma.config.ts` and `schema.prisma`; run `npx prisma migrate dev --name init --create-only -w api`, add the CHECK constraint to the generated SQL, then run `npx prisma migrate dev`.
- [ ] **Step 3:** Write `src/db/prisma.ts` and `prisma/seed.ts` (uses `hashPassword` from Task 4's `lib/crypto.ts`: create that file in this task with only `hashPassword` / `verifyPassword`, and Task 4 adds the rest).
- [ ] **Step 4: Verify**
  Run: `npm run db:seed -w api`, then `psql -U postgres -d purplemerit -c "select email, username, profile_completed_at is not null as done from users;"`
  Expected: one row `aanya@example.com | aanya | t`. Run the seed again: still one row.
- [ ] **Step 5: Verify** `npm run typecheck -w api` exits 0.
- [ ] **Step 6: Commit** (if okayed): `apps/api/prisma apps/api/prisma.config.ts apps/api/src/db apps/api/src/lib/crypto.ts apps/api/package.json apps/api/.gitignore package-lock.json`, message `add database schema, migration and demo seed`.

---

### Task 4: Sessions, email sign-up / log-in, `GET /api/me`

**Files:**
- Create: `src/lib/crypto.ts` (complete), `src/lib/sessionCookie.ts`, `src/middleware/requireAuth.ts`, `src/modules/auth/{users.repository,sessions.repository,session.service,auth.service,auth.controller,auth.routes,index}.ts`, `src/modules/me/{me.service,me.controller,me.routes,index}.ts`
- Modify: `src/app.ts` (mount routers)

**Interfaces:**
- Consumes: `prisma`, `AppError`, `validate`, `now`, shared schemas and types.
- Produces:
  - `lib/crypto.ts`: `generateToken(): string` (32 random bytes, base64url), `sha256(value: string): string` (hex), `hmacSha256(secret: string, value: string): string` (hex), `generateOtpCode(): string` (`crypto.randomInt(0, 1_000_000)` zero-padded to 6), `hashPassword(pw: string): Promise<string>` (argon2id, library defaults), `verifyPassword(hash: string, pw: string): Promise<boolean>`, `DUMMY_PASSWORD_HASH` (an argon2 hash computed once at startup, for constant-time "no such user").
  - `lib/sessionCookie.ts`: `SESSION_COOKIE = "pm_session"`, `SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000`, `setSessionCookie(res: Response, token: string, expiresAt: Date): void`, `clearSessionCookie(res: Response): void`.
  - `UsersRepository` type + `usersRepository` (Prisma): `findById(id)`, `findByEmail(email)`, `findByPhone(phone)`, `createWithEmail({ email, passwordHash })`, `createWithPhone(phone)`; each returns a `UserRecord` (Prisma `User`) or `null`. `createWithEmail` throws `AppError(409, "EMAIL_TAKEN")` on a unique violation (Prisma `P2002`).
  - `SessionsRepository`: `create({ userId, tokenHash, expiresAt })`, `findActive(tokenHash, now): Promise<{ userId: string } | null>`, `deleteByTokenHash(tokenHash)`.
  - `createSessionService(deps: { sessions: SessionsRepository; now: () => Date })` → `{ start(userId): Promise<{ token: string; expiresAt: Date }>; resolve(token): Promise<string | null>; end(token): Promise<void> }`.
  - `createAuthService(deps: { users; sessions: SessionService })` → `{ lookup(email): Promise<{ email: string; exists: boolean }>; register({ email, password }): Promise<{ user: PublicUser; session }>; login({ email, password }): Promise<{ user: PublicUser; session }> }`. Emails are trimmed and lower-cased inside the service. `login` with an unknown email runs `verifyPassword(DUMMY_PASSWORD_HASH, …)` and throws the same `AppError(401, "INCORRECT_PASSWORD", AUTH_MESSAGES.incorrectPassword)` as a wrong password.
  - `toPublicUser(user: UserRecord): PublicUser`.
  - `requireAuth: RequestHandler`: reads `req.cookies[SESSION_COOKIE]`, resolves it, sets `res.locals.userId: string`, or throws `AppError(401, "UNAUTHENTICATED")`.
  - `createMeService(deps: { users; profile reads; site reads })` → `getMe(userId): Promise<MeResponse>`. `profile` is `null` until `profileCompletedAt` is set; `avatarUrl` uses `avatarUrlFor(userId, updatedAt)` from Task 7 (define it here in `modules/profile/avatar.ts` as `` `/api/avatars/${userId}?v=${updatedAt.getTime()}` `` so Task 7 reuses it).
  - Routes: `POST /api/auth/lookup` (200), `POST /api/auth/register` (201 `{ user }` + cookie), `POST /api/auth/login` (200 `{ user }` + cookie), `POST /api/auth/logout` (204, ends the session if there is one, clears the cookie), `GET /api/me` (requireAuth, 200 `MeResponse`).
  - Each module's `index.ts` builds the service with the Prisma repositories and exports its router.

- [ ] **Step 1:** Write the files above. Controllers only read `req` / `res.locals`, call one service function, set the cookie and send JSON.
- [ ] **Step 2: Verify**
  Run: `npm run lint -w api && npm run typecheck -w api`
  Expected: exit 0.
- [ ] **Step 3: Smoke check** (dev server in background; stop it after):
  `curl -s -c jar -H 'content-type: application/json' -d '{"email":"aanya@example.com","password":"Creator@123"}' localhost:4000/api/auth/login` → 200 with `user`; `curl -s -b jar localhost:4000/api/me` → `profile.username` is `"aanya"`; a wrong password → 401 `INCORRECT_PASSWORD`.
- [ ] **Step 4: Commit** (if okayed): message `add sessions, email register/login and /api/me`.

---

### Task 5: Phone OTP (send + verify)

**Files:**
- Create: `src/modules/auth/{otp.repository,otp.service}.ts`
- Modify: `auth.controller.ts`, `auth.routes.ts`, `modules/auth/index.ts`

**Interfaces:**
- Consumes: `UsersRepository`, `SessionService`, `hmacSha256`, `generateOtpCode`, `toE164`, `toDisplay`, `env.OTP_SECRET`, `env.OTP_DEMO_CODE`.
- Produces:
  - `OtpRepository`: `latest(phone): Promise<OtpRecord | null>` (newest by `createdAt`), `countSince(phone, since: Date): Promise<number>`, `create({ phone, codeHash, expiresAt })`, `incrementAttempts(id)`, `consume(id, at: Date)`.
  - `createOtpService(deps: { otp; users; sessions; secret: string; demoCode?: string; now; log: (msg: string) => void })` → `{ send(phoneE164): Promise<{ code: string }>; verify(phoneE164, code): Promise<{ user: PublicUser; session }> }`.
  - Hash input: `hmacSha256(secret, `${phoneE164}:${code}`)` (binding the phone means a row can't be reused for another number).
  - `send` rules, in order: the latest row was created < 30s ago → `AppError(429, "OTP_COOLDOWN")`; ≥ 5 rows in the last hour → `AppError(429, "RATE_LIMITED")`; otherwise the code is `demoCode ?? generateOtpCode()`, insert a row with a 5-min expiry, and `log("OTP for <phone>: <code>")`.
  - `verify` rules: latest row missing, consumed or expired → `AppError(400, "OTP_EXPIRED")`; `attempts >= 5` → `AppError(400, "OTP_TOO_MANY_ATTEMPTS")`; hash mismatch → `incrementAttempts`, then `AppError(400, "OTP_MISMATCH", AUTH_MESSAGES.otpMismatch)`; match → `consume`, then `findByPhone ?? createWithPhone`, then `sessions.start`.
  - Routes: `POST /api/auth/otp/send` body `otpSendBodySchema` (its output is the display format; the controller calls `toE164`) → 200 `{ target: <display format> }`, plus `devCode` when `env.NODE_ENV !== "production"`. `POST /api/auth/otp/verify` body `otpVerifyBodySchema` → 200 `{ user }` + cookie.

- [ ] **Step 1:** Write the files and wire the routes.
- [ ] **Step 2: Verify** `npm run lint -w api && npm run typecheck -w api` exit 0.
- [ ] **Step 3: Smoke check:** send to `9876543210` → 200 with `target: "+91 98765 43210"` and `devCode: "482916"`; sending again immediately → 429 `OTP_COOLDOWN`; verify with `482916` → 200 + cookie; verify `000000` on a fresh code → 400 `OTP_MISMATCH`.
- [ ] **Step 4: Commit** (if okayed): message `add phone OTP send/verify`.

---

### Task 6: Password reset request

**Files:**
- Create: `src/modules/auth/{passwordResets.repository,passwordReset.service}.ts`
- Modify: `auth.controller.ts`, `auth.routes.ts`, `modules/auth/index.ts`

**Interfaces:**
- Produces:
  - `PasswordResetsRepository`: `create({ userId, tokenHash, expiresAt })`.
  - `createPasswordResetService(deps: { users; resets; webOrigin: string; now; log })` → `requestReset(email): Promise<void>`. Unknown email: do nothing (same response). Known: token = `generateToken()`, store `sha256(token)` with a 30-min expiry, `log("Password reset link for <email>: <webOrigin>/reset-password?token=<token>")`.
  - Route: `POST /api/auth/password/forgot` body `forgotBodySchema` → always 200 `{ email }` (the trimmed, lower-cased email).
- No set-new-password endpoint (user decision, spec §11).

- [ ] **Step 1:** Write and wire.
- [ ] **Step 2: Verify** `npm run lint -w api && npm run typecheck -w api` exit 0. Smoke: forgot for `aanya@example.com` logs a link; forgot for `nobody@example.com` returns the same 200 and logs nothing.
- [ ] **Step 3: Commit** (if okayed): message `add password reset request`.

---

### Task 7: Profile (username check, avatar, save)

**Files:**
- Create: `src/middleware/upload.ts`, `src/modules/profile/{profile.repository,avatar,profile.service,profile.controller,profile.routes,index}.ts`
- Modify: `src/app.ts`

**Interfaces:**
- Produces:
  - `upload.ts`: `avatarUpload = multer({ storage: memoryStorage(), limits: { fileSize: AVATAR_MAX_BYTES, files: 1 } }).single("avatar")`.
  - `avatar.ts`: `detectImageType(bytes: Buffer): "image/png" | "image/jpeg" | null` (PNG `89 50 4E 47 0D 0A 1A 0A`, JPEG `FF D8 FF`), plus `avatarUrlFor` from Task 4.
  - `ProfileRepository`: `usernamesTaken(candidates: string[], exceptUserId: string): Promise<Set<string>>`, `upsertAvatar(userId, { mime, bytes, size }): Promise<{ updatedAt: Date }>`, `getAvatar(userId): Promise<{ mime; bytes; updatedAt } | null>`, `hasAvatar(userId): Promise<boolean>`, `saveProfile(userId, fields, completedAt): Promise<void>`. `saveProfile` throws `AppError(409, "USERNAME_TAKEN", PROFILE_MESSAGES.usernameTaken)` on `P2002`.
  - `createProfileService(deps: { profile; now })` →
    - `checkUsername(userId, username, { first, last }): Promise<UsernameCheck>`. Suggestions use today's mock rule from `onboardingApi.ts` (`first.last` / `first.creator`, `first_l` / `first_1`, `itsfirst`), with taken ones removed. The caller's own username counts as available.
    - `saveAvatar(userId, file: { buffer: Buffer; size: number }): Promise<{ avatarUrl: string }>`: unknown type → `AppError(415, "AVATAR_WRONG_TYPE", PROFILE_MESSAGES.photoWrongType)`.
    - `getAvatar(userId)`.
    - `saveProfile(userId, fields: ProfileFields): Promise<{ username: string }>`: no avatar → `AppError(400, "AVATAR_REQUIRED", PROFILE_MESSAGES.photoRequired)`; sets `profileCompletedAt`.
  - Routes: `GET /api/username/check` (requireAuth, query `usernameCheckQuerySchema`) → `UsernameCheck`; `POST /api/profile/avatar` (requireAuth, `avatarUpload`; missing file → 400 `VALIDATION_FAILED`) → `{ avatarUrl }`; `GET /api/avatars/:userId` (public) → bytes with `Content-Type` = stored mime and `Cache-Control: public, max-age=31536000, immutable` (the URL changes with `?v=`), 404 `NOT_FOUND` if none; `PATCH /api/profile` (requireAuth, body `profileBodySchema`) → `{ username }`.

- [ ] **Step 1:** Write and wire.
- [ ] **Step 2: Verify** `npm run lint -w api && npm run typecheck -w api` exit 0.
- [ ] **Step 3: Smoke check** (logged in as a fresh phone user): check `aanya` → `available: false` with suggestions; upload `apps/web/public/site_avatar.jpg` as `avatar` → `{ avatarUrl }`; GET that URL → 200 `image/jpeg`; PATCH with username `aanya` → 409 `USERNAME_TAKEN`.
- [ ] **Step 4: Commit** (if okayed): message `add profile endpoints: username check, avatar, save`.

---

### Task 8: Site theme

**Files:**
- Create: `src/modules/site/{site.repository,site.service,site.controller,site.routes,index}.ts`
- Modify: `src/app.ts`

**Interfaces:**
- Produces: `SiteRepository.upsert(userId, theme: SiteTheme, completedAt: Date)` (upserts `sites` and sets `users.siteCompletedAt`); `createSiteService({ site, now })` → `saveTheme(userId, theme): Promise<SiteTheme>`; route `PATCH /api/site` (requireAuth, body `siteThemeSchema`) → 200 `SiteTheme`. `GET /api/me` (Task 4) already reads `site`.

- [ ] **Step 1:** Write and wire.
- [ ] **Step 2: Verify** lint + typecheck exit 0. Smoke: PATCH `{"colorId":"red","fontId":"urbanist"}` → 200; `/api/me` shows it; `{"colorId":"blue"}` → 400 `VALIDATION_FAILED`.
- [ ] **Step 3: Commit** (if okayed): message `add site theme endpoint`.

---

### Task 9: Rate limits and the trust-proxy note

**Files:**
- Create: `src/middleware/rateLimits.ts`
- Modify: `auth.routes.ts`, `src/app.ts`

**Interfaces:**
- Produces: `authLimiter` (10 requests per minute per IP) on lookup, register, login and forgot; `otpVerifyLimiter` (10 per minute per IP) on OTP verify. Both use express-rate-limit 8 with `standardHeaders: "draft-8"`, `legacyHeaders: false`, and a `handler` that throws `AppError(429, "RATE_LIMITED")`. Per-phone send limits already live in the OTP service (database-backed).
- `app.ts` gets this block, commented out (user decision; the explanation is in INTERVIEW_PREP.md):

```ts
// Trust proxy: OFF on purpose for the demo.
// Behind Vercel, req.ip is the proxy's address unless Express trusts X-Forwarded-For.
// The right hop count must be read from req.ips on the live deploy; a wrong number lets clients
// spoof their IP. While off, all visitors share one rate limit (stricter, never looser).
// app.set("trust proxy", 1);
```

- [ ] **Step 1:** Write and wire.
- [ ] **Step 2: Verify** lint + typecheck exit 0. Smoke: 11 quick lookups → the 11th is 429 `RATE_LIMITED`.
- [ ] **Step 3: Commit** (if okayed): message `add rate limits`.

---

### Task 10: Wire the web app to the API

**Files:**
- Create: `apps/web/src/lib/apiRequest.ts`, `apps/web/src/proxy.ts`, `apps/web/src/features/onboarding/hooks/useMe.ts`
- Modify: `apps/web/next.config.ts`, `features/auth/api/authApi.ts`, `features/onboarding/api/onboardingApi.ts`, `features/onboarding/components/WebsiteSetup.tsx`, `features/creator-site/components/ProfileColumn.tsx`, `apps/web/.env.example` (new, `API_URL=http://localhost:4000`)
- Delete: `features/onboarding/hooks/useSavedProfile.ts`

**Interfaces:**
- Consumes: the endpoints from Tasks 4–8 and the shared types.
- Produces:
  - `apiRequest<T>(path: string, options?: { method?: "GET"|"POST"|"PATCH"; json?: unknown; formData?: FormData; query?: Record<string, string> }): Promise<T>`. Uses `credentials: "same-origin"`. On a non-2xx response it reads `ApiErrorBody` and throws `new Error(code)` (or `"INTERNAL"` if the body isn't JSON). A 204 returns `undefined`.
  - `authApi.ts`: same exported names and signatures as today. `sendOtp(target)` posts `{ phone: target }` and returns `{ target }`. `verifyOtp(target, code)` posts `{ phone: target, code }`. Remove the `DEMO_*` constants and `mockDelay`.
  - `onboardingApi.ts`: `checkUsername(username, name)` → GET with query `{ u, first, last }`; `uploadAvatar(file): Promise<{ file: File; avatarUrl: string }>` (keeps `file` so `CropPhotoModal` stays unchanged); `saveProfile(values: ProfileFormValues): Promise<{ username: string }>` sends only the names and the username; new `getMe(): Promise<MeResponse>`; `saveSiteTheme(theme)` → PATCH. Remove the sessionStorage code, `SavedProfile`, `readSavedProfile` and `SAVED_PROFILE_KEY`.
  - `useMe(): MeResponse | null`: runs `useFetch(getMe)` once on mount and returns `data`.
  - `WebsiteSetup.tsx`: `const me = useMe()`; username `me?.profile?.username || FALLBACK_USERNAME`; `avatarSrc={me?.profile?.avatarUrl}`.
  - `ProfileColumn.tsx`: `<Image … unoptimized={avatarSrc.startsWith("/api/")} />` (the API serves the cropped image at its final size; the optimizer would need extra config for query strings). Update the comment above it.
  - `next.config.ts`: `async rewrites() { return [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/:path*` }]; }`.
  - `src/proxy.ts`: `export function proxy(request: NextRequest)`. If there's no `pm_session` cookie, `NextResponse.redirect(new URL("/", request.url))`; otherwise `NextResponse.next()`. `export const config = { matcher: ["/onboarding/:path*"] }`.
- Root `package.json` `dev` already runs `turbo run dev`, which now starts shared (watch), api and web.

- [ ] **Step 1:** Read `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md` and the `rewrites` page under `app/api-reference/config/next-config-js/`, then write the files above.
- [ ] **Step 2: Verify**
  Run: `npm run lint -w web && npm run typecheck -w web`
  Expected: exit 0, and `grep -rn "mockDelay\|sessionStorage\|DEMO_" apps/web/src/features/*/api` finds nothing.
- [ ] **Step 3: Manual check** with `npm run dev`: sign up with a new email → 3f; upload a photo, username, Continue → 3g shows your photo and `creators.app/<username>`; Complete → `/bookings`. Open `/onboarding/profile` in a private window → redirected to `/`.
- [ ] **Step 4:** Update `TODO.md`: mark the "API phase: PLUGS" rows done and the zSchema move done.
- [ ] **Step 5: Commit** (if okayed): message `connect web app to the API`.

---

### Task 11: API tests (unit + integration)

Runs only now, per the user's verification rule.

**Files:**
- Create: `apps/api/vitest.config.ts`, `apps/api/.env.test` (gitignored; same as `.env` with `DATABASE_URL` → `purplemerit_test`, `NODE_ENV=test`), `test/helpers/fakes.ts` (in-memory repositories implementing each repository type), `test/helpers/db.ts` (`resetDb()`: `TRUNCATE users, sessions, otp_codes, password_resets, avatars, sites CASCADE`), `test/unit/{auth,otp,profile,session}.service.test.ts`, `test/integration/{auth,otp,profile,site,me,errors}.routes.test.ts`
- Modify: `apps/api/package.json` (dev deps `vitest`, `supertest`, `@types/supertest`; script `test:db: dotenv -e .env.test -- prisma migrate deploy`)

Integration tests import `createApp()` and use `supertest.agent(app)` so cookies persist. `vitest.config.ts` parses `.env.test` with `dotenv.parse` into `test.env` and sets `fileParallelism: false`, so integration files don't race on the shared test database.

**Unit tests (fakes + fixed `now`):**
- `auth.service`: "normalises email case and spaces" (`register(" Aanya@Example.com ")` then `lookup("aanya@example.com").exists === true`); "login with unknown email throws INCORRECT_PASSWORD"; "login with wrong password throws INCORRECT_PASSWORD"; "register duplicate throws EMAIL_TAKEN".
- `otp.service`: "all accepted phone formats map to one E.164 number" (`toE164` of the `phoneFormSchema` outputs for `9876543210`, `+919876543210`, `919876543210` are all `+919876543210`); "second send within 30s throws OTP_COOLDOWN"; "send after 30s works"; "6th send within an hour throws RATE_LIMITED"; "demo code is issued when set"; "wrong code increments attempts and throws OTP_MISMATCH"; "after 5 wrong attempts throws OTP_TOO_MANY_ATTEMPTS even with the right code"; "code older than 5 minutes throws OTP_EXPIRED"; "used code can't be reused (OTP_EXPIRED)"; "first verify creates the user, second verify reuses it".
- `profile.service`: "taken username returns suggestions aanya.kapoor, aanya_k, itsaanya for Aanya Kapoor"; "suggestions that are also taken are removed"; "own username counts as available"; "saveProfile without avatar throws AVATAR_REQUIRED".
- `session.service`: "resolve returns null after expiry"; "end makes resolve return null".

**Integration tests (real test database, `resetDb()` before each):**
- auth: lookup exists / not; register 201 sets an `HttpOnly` `pm_session` cookie with `SameSite=Lax`; register duplicate → 409 `EMAIL_TAKEN`; login ok / wrong → 401; logout → 204, then `/api/me` → 401.
- otp: send → 200 with `target` `"+91 98765 43210"` and `devCode`; verify ok sets the cookie; wrong → 400 `OTP_MISMATCH`.
- profile: username check needs auth (401 without the cookie); avatar PNG upload → `avatarUrl` matches `/api/avatars/<id>?v=\d+`; "rejects a text file named photo.png" → 415 `AVATAR_WRONG_TYPE`; a 6MB file → 413 `AVATAR_TOO_LARGE`; PATCH without avatar → 400 `AVATAR_REQUIRED`; PATCH with a taken username → 409 `USERNAME_TAKEN`; PATCH ok → `/api/me` has the profile.
- site: PATCH ok → `/api/me.site`; an invalid colour → 400 `VALIDATION_FAILED`.
- errors: unknown route → 404 `NOT_FOUND` body shape; malformed JSON → 400 `VALIDATION_FAILED`; no response body contains `"stack"`.

- [ ] **Step 1:** Migrate the test database: `npm run test:db -w api`.
- [ ] **Step 2:** Write the helpers and the tests above.
- [ ] **Step 3: Run**
  Run: `npm test -w api`
  Expected: all pass. A failure means fixing the code (or the test if the test is wrong), then running again.
- [ ] **Step 4: Commit** (if okayed): message `add API unit and integration tests`.

---

### Task 12: End-to-end check (Playwright) and README

**Files:**
- Create: `apps/web/playwright.config.ts` (starts `npm run dev` at the root via `webServer`, base URL `http://localhost:3000`), `apps/web/e2e/signup.spec.ts`
- Modify: `apps/web/package.json` (dev dep `@playwright/test`, script `e2e`), `README.md`

**Tests:**
- "email sign-up reaches the dashboard": new random email → Create Account with `Test@1234` → 3f upload `e2e/fixtures/avatar.png`, crop, Save Photo, names, username `e2e<random>` → Continue → 3g shows `creators.app/e2e<random>` → Complete → URL `/bookings`.
- "demo login": `aanya@example.com` / `Creator@123` → lands on `/onboarding/profile`.
- "wrong password shows Figma's error": `Incorrect password. Try again or reset it.` is visible.
- "phone sign-in with the demo code": `9876543210` → code `482916` → `/onboarding/profile`.
- "guard redirects without a session": a fresh context visits `/onboarding/website` → URL `/`.
- "stale cookie on 3f doesn't crash the page": add the cookie `pm_session=bogus` → visit `/onboarding/profile` → the card renders; the username check fails quietly.

**README** (for reviewers): what the app is; the live URL (filled in Task 13); demo credentials (email, password, phone + code); how to run locally (Node 20+, PostgreSQL, copy both `.env.example` files, `npm install`, `npm run db:migrate -w api`, `npm run db:seed -w api`, `npm run dev`); architecture in 5 lines (layers, shared schemas, rewrite, sessions); OTP codes and reset links appear in the API log.

- [ ] **Step 1:** `npx playwright install chromium`, then write the config and tests.
- [ ] **Step 2: Run** `npm run e2e -w web`. Expected: 6 passed.
- [ ] **Step 3:** Run the root `npm run lint && npm run typecheck && npm run build`. Expected: all exit 0.
- [ ] **Step 4:** Write the README.
- [ ] **Step 5: Commit** (if okayed): message `add end-to-end tests and README`.

---

### Task 13: Deploy on Vercel (user-led, last)

The user does the dashboard steps; Claude gives exact values and checks the result.

- [ ] **Step 1:** Read the current Vercel Express docs to confirm which entry file Vercel picks up (`src/app.ts` default export). If it would pick up `src/server.ts`, rename the local entry to `src/dev.ts` and update the `dev` script.
- [ ] **Step 2 (user):** Import the GitHub repo as project **purplemerit-api**, root directory `apps/api`. Build command: `npx prisma generate && npx prisma migrate deploy` (plus the shared build: `npm run build -w @purplemerit/shared`, run from the monorepo root as Vercel's monorepo docs describe).
- [ ] **Step 3 (user):** In that project, Storage → create a Neon Postgres (free) and connect it; confirm `DATABASE_URL` is the **pooled** URL. Add env `OTP_SECRET` (new random value), `OTP_DEMO_CODE=482916`, `NODE_ENV=production`, `WEB_ORIGIN` (filled after Step 4).
- [ ] **Step 4 (user):** Import the repo again as project **purplemerit-web**, root directory `apps/web`, env `API_URL=https://<api project URL>`. Then set `WEB_ORIGIN` on the API project to the web URL and redeploy the API.
- [ ] **Step 5:** Seed production once from the local machine: `DATABASE_URL=<Neon URL> npm run db:seed -w api` (the user pastes the URL into their own terminal, not into chat).
- [ ] **Step 6: Live check** (Claude, by HTTP and by hand): `<web>/api/auth/lookup` for the demo email → `exists: true`; the full email journey and the phone demo code work on the live URL; the cookie is set on the web domain.
- [ ] **Step 7:** Log `req.ips` once on the live API to record the real hop count in INTERVIEW_PREP.md (trust proxy stays commented out). Remove the log.
- [ ] **Step 8:** Put the live URL in the README. Commit (if okayed): message `add live URL to README`.
- [ ] **Step 9:** Final INTERVIEW_PREP.md pass: anything learned during the build (deviations, gotchas).
