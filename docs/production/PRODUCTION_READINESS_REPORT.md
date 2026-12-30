# FleetWala — Production Readiness Report (FW-P16 Online Pilot)

**Founder:** Ankul Pal | **Market:** India | **Date:** 2026-12-30  
**Commit:** `3a8e8d4` (+ 360px `/download` polish) on `origin/fleetwala-v2-delivery-rebuild`

## Infrastructure & Data Ownership
- **Database, Auth & Private Storage:** Hosted Supabase (`jigbzsaaowtyaqhreplg`, PG 17.12, `ap-northeast-1`), migrations **`001`–`040` ALL SYNCED** (backed up at `hosted-backups/jigbzsaaowtyaqhreplg/pre-fw-p16`, restore-rehearsed cleanly).
- **Web Frontend & Pilot APK:** Vercel (`fleetwala1`, `https://fleetwala.app`). All 13 live routes return `HTTP 200`, signed APK `56,026,675` B serves with `application/vnd.android.package-archive`.
- **Backend API:** Render (`fleetwala`, `https://api.fleetwala.app`), `GET /api/healthz` `200 OK` (`commit: "3a8e8d4"`, `paymentsEnabled: false`), `POST /api/payments/checkout` `403 PAYMENTS_DISABLED`.

## Three Separate Go/Hold Decisions
| Gate | Decision | Rationale |
|---|---|---|
| **1. Controlled Pilot (2–3 hiring managers + friends w/ Google/Email)** | **GO (with Vercel plan check)** | Live web, API, DB (`001`–`040`), single-use team invite links, mandatory mobile guard, `PAYMENTS_ENABLED=false`, EN/HI policies, outside-app deletion, and signed `1.0.4+5` APK are all live and verified. Note: verify Vercel plan eligibility (Hobby forbids commercial use) and SMS live credit balance before onboarding managers requiring SMS OTP. |
| **2. Public APK Promotion** | **HOLD** | Physical Android device end-to-end verification is **`NOT TESTED`** (no USB phone attached), and live **ConnectOTP SMS delivery** is **`NOT TESTED`** in FW-P16 (trial expiry / balance / DLT sender header must be confirmed in ConnectOTP dashboard). |
| **3. Google Play Store Submission** | **HOLD (Prep Kit Ready)** | Private signed AAB (`40.64 MB`) and complete checklist/listings/Data Safety worksheet are ready in `D:\Downloads\Fleet-Wala-Builder\play-store\`. Pending: physical device test, live SMS verification, final corporate office address & active support mailbox (`support@fleetwala.app`), Play Console screenshots/feature graphic, and 14-day closed test track. |
