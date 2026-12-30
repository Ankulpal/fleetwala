# FleetWala — Security Review

**Date:** 2026-12-30  
**Scope:** Backend API, Supabase SQL migrations (`001`–`036`), Web App (`artifacts/fleetwala`), Android App (`FleetWala-Android`).

## Findings & Mitigations
| Area | Finding / Control | Status |
|---|---|---|
| **Payments Disabled** | `PAYMENTS_ENABLED` defaults to `false`; all `/api/billing/*` & `/api/payments/*` return `403 PAYMENTS_DISABLED`; migration `036` trigger blocks `payment_orders` writes when `billing_settings.enabled=false`. | PASS |
| **No Hardcoded Secrets / Service Role** | Android `app.json` holds only `VITE_SUPABASE_URL`, `VITE_ENABLE_LIVE`, and `sb_publishable_*`. No `service_role` key anywhere in web or Android client code. | PASS |
| **Authentication & Fixed OTPs** | Release builds contain zero hardcoded OTPs. `FW_PREVIEW` is strictly isolated to `com.fleetwala.seeker.preview` and excluded from `build-release.ps1`. ConnectOTP hook verifies Standard Webhooks HMAC-SHA256. | PASS |
| **Employer Mobile Verification** | `ProtectedEmployerRoute`, `login.tsx`, `signup.tsx`, and `callback.tsx` now block ALL unverified employers (including Google OAuth logins) from `/employer/*` routes. | PASS |
| **Admin Isolation** | Zero public admin registration. Admin access strictly requires `public.admin_principals` allowlist enforced via PostgreSQL RLS. | PASS |
| **Private Resumes & Storage** | Resumes (`pdf`, `doc`, `docx`, max 5 MB) stored in private `worker-private-documents` bucket; accessed only via `get_applicant_documents` RPC + 120s signed URLs verifying active org ownership. | PASS |
| **Safe Logging** | OTP values never logged; mobile numbers masked (`+91XXXXXX3186`); Bearer tokens redacted from error logs. | PASS |
| **API Hardening** | Express 5 with `x-powered-by` off, HSTS in prod, `nosniff`, `DENY` framing, CORS allowlist, `100kb` JSON limit, 120 req/min rate limit. | PASS |
| **Local Web Build Env Warning (`FW-BUG-009`)** | **FIXED in FW-P15:** `vite.config.ts` ignores `.env.local` on prod `build`, prioritizes `process.env`, and throws `[FW-BUILD-GUARD]` on any `localhost`/`127.0.0.1` URL or `VITE_ISOLATED_LOCAL_ONLY=true`. Verified **0 localhost leaks** in prod bundle. | PASS |
| **Supabase Security Advisor (hosted)** | `auth_leaked_password_protection` warning noted in Report 29; enable in Supabase Dashboard Auth settings. | PARTIAL |
| **Pending Migrations** | `035` and `036` are local and verified structurally; apply to hosted DB only after backup & founder approval. | PARTIAL |
