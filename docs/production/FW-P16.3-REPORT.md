# FleetWala — FW-P16.3 Report (Employer Signup, Mobile OTP, Company Registration & First Job)

**Founder:** Ankul Pal | **Scope:** Employer web onboarding (`artifacts/fleetwala`), API capability diagnostics, local-only DB idempotency migration `042`, isolated local & headless Chrome verification  
**Production Base (Untouched — Rollback Target):** `fleetwala-v2-delivery-rebuild` at `f0e02069eabb406998c55d720b696631d130bd9e` (`https://fleetwala.app`, `https://api.fleetwala.app`, `PAYMENTS_ENABLED=false`)  
**Working / Preview Branch:** `fix/fw-p16-3-employer-onboarding` (built on top of `242880d4778cb84b132a54c1cff657e8de00ccec`)  
**Hosted Supabase Project:** `jigbzsaaowtyaqhreplg` (`001`–`041` synced; **migration `042` kept LOCAL-ONLY until live SMS is unblocked and founder approves release**)  
**Privacy / Secrets:** Zero user IDs, personal emails (except public support `ankulpal983@gmail.com`), phone numbers, tokens, OTPs, API keys, or secrets appear in this report or in Git.

---

## 1. Root Causes Diagnosed (Without Repeating FW-P16.2 Cleanup)

| Area | Finding | Evidence |
|---|---|---|
| **Email confirmation & stale redirect** | Legacy flow redirected straight to `/employer` with the mobile guard inside the dashboard shell, and stale `next=/employer` could win over company setup after OTP. | Fixed across `242880d` + FW-P16.3 pre-Shell routing in `App.tsx`, `route-guards.tsx`, `login.tsx`, `signup.tsx`, and `employer-setup.ts`. |
| **Role resolution timeout ambiguity** | A transient role-read timeout previously defaulted an authenticated session into a worker flow (`4000ms` timeout). | Raised to `12000ms`, added `roleResolved` / `roleError` in `auth-context.tsx`, and added bilingual `RoleResolutionRetry` panel in `App.tsx`. |
| **Verify Mobile capabilities UX** | Unresponsive / hidden form on failed capability check, cold-start HTML warm-up, `429`, `5xx`, or timeout, with no Retry button. | Classified `failureReason` (`timeout` / `rate_limited` / `warmup_html` / `service_error` / `network`) + `content-type: application/json` validation in `supabase.ts`, shimmer skeleton + bilingual retry (never resends OTP) + `ankulpal983@gmail.com` in `verify-mobile.tsx`. |
| **Live API & CORS (`api.fleetwala.app`)** | Healthy and allows web origin `https://fleetwala.app`. | `GET https://api.fleetwala.app/api/auth/capabilities` → `HTTP 200` (`access-control-allow-origin: https://fleetwala.app`, `phoneAuthEnabled: true`, `mode: "connectotp_live"`, `provider: "connectotp"`, `simulated: false`, `otpLength: 6`, `resendCooldownSeconds: 30`, `paymentsEnabled: false`). `GET /api/healthz` → `HTTP 200` (`commit: "f0e0206"`, `paymentsEnabled: false`). |
| **Why recruiter saw no SMS on 2026-12-31** | `public.sms_webhook_events` has **0 events on 2026-12-31**. Old UI bugs blocked the recruiter before reaching the SMS hook. | Live redacted query on `jigbzsaaowtyaqhreplg`. |
| **Live ConnectOTP SMS blocker (`BLOCKED`)** | Only 1 historical row in `sms_webhook_events` (`2026-12-07T09:03:21.324Z`, `provider: "connectotp"`, `mode: "connectotp_live"`, `decision: "rejected"`, `credit_consumed: false`, **`http_status: 502`**). ConnectOTP dashboard login, balance, trial status, and template are not accessible locally. | Marked **`BLOCKED`**. Zero SMS credits purchased; zero payment features enabled. |
| **Company profile hydration & approval banners** | `/employer/company` did not hydrate all saved fields from `employers` + `verification_note`, and `/employer` / `/employer/jobs` / `/employer/company` lacked clear bilingual verification-state banners. | Added `getLiveEmployerProfile(employerId)` in `repo.ts` and `CompanyVerificationBanner` + React Query hydration in `employer.tsx`. GSTIN remains removed (no approved storage path). |
| **Concurrent company registration race** | Double-click or multi-tab submit on `register_employer` needed server-side serialization. | Added additive migration `042_employer_registration_idempotency.sql` using `pg_advisory_xact_lock(hashtext('register_employer:' || auth.uid()::text))` (tested **LOCAL-ONLY**, NOT pushed to hosted). |
| **Bug caught in base commit `242880d`** | `artifacts/fleetwala/src/pages/management.tsx:247` passed `fetchAuthCapabilities` directly as React Query `queryFn`, causing `TS2769` / `TS2339` after `signal?: AbortSignal` was added. | Fixed via `queryFn: ({ signal }) => fetchAuthCapabilities(signal)`. |
| **Existing contract test mismatch** | `mandatory-mobile-and-release.test.ts` checked for literal `if (!status.phoneVerified)` in `signup.tsx` after `signup.tsx` switched to shared helper `employerDestination(status, nextPath)`. | Updated test to assert both `signup.tsx` delegates to `employerDestination(status, nextPath)` and `employer-setup.ts` enforces `status.phoneVerified ? target : '/verify-mobile?next=...'`. |

---

## 2. Live Account Continuity (Redacted)

- **Hosted `auth.users` total:** `2` (`employers: 0`, `jobs: 0`, `preproduction_access_settings.restricted_mode: false`).
- **Existing recruiter (slot 1):** `is_admin: false`, `has_membership: false`, `is_worker: false`, `email_confirmed: true`, `phone_confirmed: false`, `providers: ["email"]`, `meta_role: "employer"`. **Confirmed: this recruiter can sign in and continue onboarding without signing up again.**
- **Admin (slot 2):** `is_admin: true`, `email_confirmed: true`, `providers: ["email", "google"]`. **Untouched.**
- **FW-P16.2 cleanup:** NOT repeated.

---

## 3. Verification Matrix (Strictly Separated by Environment)

| Layer | Status | Evidence |
|---|---|---|
| **Web TypeScript (`tsc --noEmit`)** | **PASS** | `@workspace/fleetwala` clean exit `0` after fixing `management.tsx:247`. |
| **Web Unit / Contract Tests (Mocked & RLS Negatives)** | **PASS** | `146/146` passed, `0` failed, `0` skipped (`5` suites, `13.8s`), including expanded `employer-setup.test.ts` (direct `/employer`, `/employer/company`, `/verify-mobile?next=%2Femployer`, `fetchAuthCapabilities` `200`/`429`/`502`/`text/html`/`AbortError`) and updated `mandatory-mobile-and-release.test.ts`. |
| **API Server Tests (Mocked / Unit)** | **PASS** | `12/12` passed, `0` failed, `0` skipped (`25.2s`), including cumulative SMS cap and ConnectOTP key corruption / `upstreamStatusCode` checks. |
| **Production Vite Build (`vite build`)** | **PASS** | Built cleanly with `VITE_ENABLE_LIVE=true`, `VITE_API_BASE_URL=https://api.fleetwala.app`, `VITE_PAYMENTS_ENABLED=false` (`index-CmnyFp81.js`, `employer-WjooN-2t.js`, `verify-mobile-BDUj6F2i.js`, `employer-onboarding-D5KtlWe4.js`, `1m 41s`). |
| **Migration `042` (Isolated Local DB `127.0.0.1:54321`)** | **PASS (LOCAL-ONLY)** | Applied twice cleanly (idempotent); `supabase/tests/042_employer_registration_idempotency.sql` → `PASS`. **NOT pushed to hosted Supabase.** |
| **Isolated Local DB E2E (`verify-fw-p16-3-e2e.mjs`)** | **PASS** | `FW_P16_3_LOCAL_E2E: "PASS"` — unverified mobile blocked server-side, phone link preserves user ID, duplicate phone rejected (no merge), concurrent `Promise.all([register_employer, register_employer])` returns single org, company profile reload persisted, job draft/submit hidden while org pending, admin verify & approve makes job visible, team invite reuses existing org, worker blocked from employer jobs. |
| **Isolated Headless Chrome CDP E2E (`scripts/test-fw-p16-3-browser.mjs`)** | **PASS** | Built against local Supabase (`127.0.0.1:54321`) + mock capabilities server into temp directory (`os.tmpdir()/fw-p163-dist-*`). Unauthenticated direct routes pass; unverified recruiter routes to `/verify-mobile` (zero dashboard flash); `502` → Retry → HTML warm-up → direct `/employer` bounce-back → Retry → `200 OK` OTP form recovery (`capCalls: 5`, `otpCalls: 0`); verified recruiter completes all 5 onboarding steps; `/employer/company` full page reload hydrates saved fields (`company_profile_reload_persisted: PASS`); `/employer/jobs` renders pending approval banner; zero horizontal overflow at `360x800`, `390x844`, `768x1024`, `1280x800` across `/verify-mobile`, `/onboarding/employer`, and `/employer/company`. Note: pre-existing nested `<a>` dev warning in `<Wordmark><FleetWalaWordmark /></Wordmark>` remains outside FW-P16.3 scope. |
| **Live API & CORS (`api.fleetwala.app`)** | **PASS** | `/api/auth/capabilities` & `/api/healthz` HTTP `200`, CORS allows `https://fleetwala.app`, `paymentsEnabled: false`. |
| **Real Live SMS Delivery (ConnectOTP)** | **BLOCKED** | Historical `2026-12-07` HTTP `502` (`credit_consumed: false`). ConnectOTP dashboard access/credits/template required from founder before live OTP verification. |
| **Vercel Preview (`fix/fw-p16-3-employer-onboarding`)** | **PUSHED (BRANCH ONLY)** | Pushed ONLY to `origin/fix/fw-p16-3-employer-onboarding`. Vercel CLI is not installed locally; GitHub-linked Vercel preview builds automatically from the branch. |
| **Production (`https://fleetwala.app`)** | **HELD AT `f0e0206`** | Deliberately NOT promoted while live SMS is `BLOCKED`. Rollback target remains `f0e0206`. |

---

## 4. Modified & Added Files

- `artifacts/fleetwala/src/App.tsx`
- `artifacts/fleetwala/src/components/route-guards.tsx`
- `artifacts/fleetwala/src/lib/auth-context.tsx`
- `artifacts/fleetwala/src/lib/employer-setup.test.ts`
- `artifacts/fleetwala/src/lib/mandatory-mobile-and-release.test.ts`
- `artifacts/fleetwala/src/lib/repo.ts`
- `artifacts/fleetwala/src/lib/supabase.ts`
- `artifacts/fleetwala/src/pages/auth/login.tsx`
- `artifacts/fleetwala/src/pages/auth/signup.tsx`
- `artifacts/fleetwala/src/pages/auth/verify-mobile.tsx`
- `artifacts/fleetwala/src/pages/employer.tsx`
- `artifacts/fleetwala/src/pages/management.tsx`
- `artifacts/fleetwala/src/pages/onboarding/employer-onboarding.tsx`
- `artifacts/fleetwala/scripts/test-fw-p16-3-browser.mjs` *(new isolated Chrome CDP regression test)*
- `supabase/migrations/042_employer_registration_idempotency.sql` *(new, LOCAL-ONLY — not pushed to hosted)*
- `supabase/tests/042_employer_registration_idempotency.sql` *(new, LOCAL-ONLY)*
- `docs/production/FW-P16.3-REPORT.md` *(this report)*

---

## 5. Minimum Founder Action Before Production Promotion

1. Open the **ConnectOTP dashboard** and check the `2026-12-07` HTTP `502` error (account balance / credits / trial status / approved OTP template / sender ID).
2. Test **1 real `+91` OTP** privately on the Vercel preview deployment for branch `fix/fw-p16-3-employer-onboarding` (do not share the OTP in chat).
3. Once live OTP succeeds, approve:
   - Pushing migration `042_employer_registration_idempotency.sql` to hosted Supabase `jigbzsaaowtyaqhreplg`.
   - Merging/promoting `fix/fw-p16-3-employer-onboarding` to `fleetwala-v2-delivery-rebuild` (keeping `f0e0206` as rollback target).
4. Payments remain strictly disabled (`PAYMENTS_ENABLED=false`) and Google Play Store stays untouched.
