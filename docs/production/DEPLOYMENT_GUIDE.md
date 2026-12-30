# FleetWala — Deployment Guide & Infrastructure Map (FW-P16)

## Actual Verified Infrastructure & Data Ownership
| Component | Host / Project | What It Stores / Serves |
|---|---|---|
| **Database, Auth & Storage** | Hosted Supabase (`jigbzsaaowtyaqhreplg`, PG 17.12, `ap-northeast-1`) | All PostgreSQL records (`001`–`040`), GoTrue Auth users/sessions (Google/Email/Phone), RLS policies, private resumes (`worker-private-documents`), audit logs, team invites, deletion requests. |
| **Web Frontend & Pilot APK** | Vercel (`fleetwala1`, `https://fleetwala.app`, tracking `fleetwala-v2-delivery-rebuild`) | React/Vite SPA (`/download`, `/login`, `/signup`, `/employer`, `/admin`, `/invite/:token`, all 6 EN/HI public policy pages) + `/downloads/FleetWala-1.0.4-pilot.apk` (`Content-Type: application/vnd.android.package-archive`). **Founder Action:** Verify Vercel plan type (Hobby vs Pro) for commercial/business pilot eligibility! |
| **Backend API** | Render (`fleetwala`, `srv-dc42ltt9el5s73a24400`, `https://api.fleetwala.app`) | Express 5 API (`/api/healthz`, `/api/auth/capabilities`, `/api/auth/sms-hook`, `/api/billing/status`, `403` payment blocks) + optional `SERVE_STATIC_WEB=true` static fallback if Vercel Hobby proves ineligible. |
| **Git Remote** | `https://github.com/ankulpal983-arch/fleetwala` (`fleetwala-v2-delivery-rebuild`) | Commit `3a8e8d4` pushed normally (NO force push; NO secrets or private AAB). |

## Access Model Enforced (FW-P16)
- **Employers (`/login`, `/signup`, `/employer`):** Open online for pilot hiring managers. Supports Google & Email/Password. **Mandatory `+91` mobile verification** enforced on UI + DB for ALL employers including Google OAuth. Managers can invite teammates via **single-use, expiring, org-bound links** (`/invite/:token`).
- **Admin (`/login?next=%2Fadmin`, `/admin`):** Sign-in URL online; dashboard/APIs strictly locked to `public.admin_principals` via RLS. Zero public admin registration.
- **Job Seekers (Web DISABLED → Android App):** All legacy seeker web routes (`/`, `/welcome`, `/first-launch`, `/worker`, `/jobs`, `/saved`, `/applications`, `/interviews`, `/messages`, `/notifications`, `/profile`, `/settings`, `/onboarding/worker`) redirect to **`/download`**. Service worker cache bumped to `fleetwala-static-v3-pilot` to clear stale caches.
- **Public Policies (EN & HI, signed-out):** `/privacy`, `/terms`, `/refund-policy`, `/delete-account`, `/community-guidelines`, `/support`.
- **Payments:** Strictly disabled (`PAYMENTS_ENABLED=false`) on API (`403`), UI, and DB trigger.

## Rollback Steps
1. **Database Lock (Instant, Zero Data Loss):** `UPDATE public.preproduction_access_settings SET restricted_mode = true, updated_at = now() WHERE singleton = true;`
2. **Web / API Rollback:** Revert to commit `ac32415` on Vercel / Render dashboard (or git revert `3a8e8d4`).
3. **Database Backup:** Protected dump at `D:\Downloads\Fleet-Wala-Builder\hosted-backups\jigbzsaaowtyaqhreplg\pre-fw-p16\`.
