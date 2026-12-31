# FleetWala — CTO Continuity Log (FW-P16 COMPLETE)

**Founder:** Ankul Pal | **Commit:** `aeb75cb` (`origin/fleetwala-v2-delivery-rebuild`)  
**Hosted Supabase:** `jigbzsaaowtyaqhreplg` (PG 17.12, `ap-northeast-1`, migrations **`001`–`041` ALL SYNCED**)  
**Live Web & Pilot APK:** Vercel `fleetwala1` (`https://fleetwala.app`, commit `aeb75cb` LIVE)  
**Live Backend API:** Render `fleetwala` (`https://api.fleetwala.app`, `paymentsEnabled: false`, `checkout` → `403`)  
**Default Public Android Pilot APK:** `D:\Downloads\Fleet-Wala-Builder\pilot\FleetWala-1.0.4-pilot.apk` (`1.0.4+5`, `56,026,675` bytes, `53.43 MB`, SHA-256 `c489780363704029f32bba16326660e8e48d55535abda81dd1747847b585c49c`)  
**New Controlled-Test Android APK:** `D:\Downloads\Fleet-Wala-Builder\pilot\FleetWala-1.0.5-pilot.apk` (`1.0.5+6`, `56,157,987` bytes, `53.56 MB`, SHA-256 `438cc9fb01fe75c10f03c878e6eb19be63178b98512067694849eeda7fde0f61`, Cert SHA-256 `6cea218d88e270387065a66ec3d8a7155cd0a26b04a8e90130dc14a8c39dc1fc` — awaiting physical phone check)  
**Private Play Store AAB:** `D:\Downloads\Fleet-Wala-Builder\play-store\FleetWala-1.0.4-play.aab` (`42,611,763` bytes, `40.64 MB`, SHA-256 `a793205be3bbf90cc29db86e46c32d4be2e0f9a2100cb4989615ac95b125b6f8` — PRIVATE ONLY)  
**Last Updated:** 2026-12-31  

## Completed in FW-P16.2 (One-Time Live Pilot Cleanup + Employer Avatar Reconciliation)
See full evidence in [FW-P16.2-REPORT.md](FW-P16.2-REPORT.md).
- **LIVE One-Time Cleanup (`VERIFIED` + Idempotent No-Op):** Removed exact `6` old non-admin Auth users (`EMPLOYER_ONLY: 1`, `WORKER_ONLY: 3`, `AUTH_NO_PROFILE: 2`) and obsolete pilot rows (`employers=0`, `workers=0`, `jobs=0`, `apps=0`, `convs=0`, `messages=0`, `anon get_public_published_jobs=0`). Original Admin Auth ID, `admin_principals=1`, `["email", "google"]` identities, `user_accounts=1`, and `45` governance `audit_log` rows (`8` admin actors) preserved untouched. Run 2 = strict `0` no-op.
- **Fresh-Signup Readiness:** Verified in isolated local rehearsal (same email/phone → new Auth ID, `0` restored profiles) + live `/auth/v1/settings` (`email`, `google`, `phone` enabled; `disable_signup: false`). Zero dummy users/jobs left on live.
- **Employer Avatar (`02bbd5d6beb3bda8e63b0dbfc40483292ee11c1e`):** Reconciled cleanly and confirmed already LIVE on `https://fleetwala.app` (`index-m9M6idOj.js`). Added unit test #11 (`predeployment-audit.test.ts`: **11/11 PASS**) and fixed `App.tsx` dev-mode `lazy` import order bug. Interactive local browser smoke test marked **`BLOCKED`** (AUIT webview timeout).

## Completed in FW-P16.1
See full evidence in [FW-P16.1-STATUS.md](FW-P16.1-STATUS.md).
- **Public Website (`LIVE`):** White EN/HI landing page at `/` (`7.33 kB` gzip), exact `FW` vector mark from `fleetwala.xml`, studio 3D hero (`fleetwala-hero-3d.jpg`), real ISO 18004 QR SVG (`download-qr.svg`), `mailto:ankulpal983@gmail.com` across web & Android, expandable `<details>` SHA-256/cert/install guide, **0** recurring API calls over 75+ sec idle, **0** overflow at `320–1440px`.
- **Admin Route Migration (`LIVE`):** `/admin` → `/operations/console` (`Cache-Control: no-store, private`, `X-Robots-Tag: noindex, nofollow`); `/admin` returns neutral 404 with zero mentions of `/operations/console`; `robots.txt` disallows `/operations/`; zero admin links on public pages/sitemap.
- **Consented Résumé & Performance (`LIVE`):** Migration `041_resume_snapshot_and_perf_indexes.sql` synced (`001`–`041` matched), Employer React Query dedupe (no 60s unconditional polling), sandboxed PDF preview & explicit Download résumé button.
- **Android `1.0.5+6` (`PARTIAL` — built & signed, not yet hardware-tested):** Shimmer skeletons, 300ms debounced search, 60s tab cache, Undo unsave, fixed vs incentive pay, pre-apply résumé consent (`apply_to_job_with_resume`), `flutter analyze` 0 errors, `flutter test` 7/7 PASS, cert matches `1.0.4`. Kept `1.0.4` as public default per Section 10.
- **Pilot Data Cleanup (`HOLD` live / `VERIFIED` rehearsal):** Fresh backup `pre-fw-p16-1` + clean isolated `fw_cleanup_rehearsal` (`ADMIN=1`, all business rows `0`, `ORPHAN_APPS=0`). Live Auth deletion on **HOLD** (2 ambiguous `AUTH_NO_PROFILE` rows + no local `service_role` key).
- **Verification:** Web `typecheck` + `135/135` + audit #10 (`10/10`) PASS, API `12/12` PASS, live `/api/healthz` `200` (3/3 runs), `paymentsEnabled: false`, `checkout` → `403`.

## Completed in FW-P16
1. **Hosted Supabase Backup, Restore Rehearsal & Migrations `035`–`040`:**
   - Backup saved outside Git: `D:\Downloads\Fleet-Wala-Builder\hosted-backups\jigbzsaaowtyaqhreplg\pre-fw-p16\` (`schema.sql` 233,727 B, `data.sql` 113,631 B).
   - Isolated restore rehearsal (`fw_restore_rehearsal`) passed (`REHEARSAL_FULL_PASS`, 100% row-count preservation).
   - Applied `035`–`040` (`038` fixed `FW-BUG-015`, `039`–`040` fixed `FW-BUG-016`/`016b`). All `001`–`040` matched on `jigbzsaaowtyaqhreplg`.
2. **Access Model Enforced:**
   - Employer web signup/login open online (Google + Email/Password + mandatory `+91` mobile verification).
   - Single-use expiring org-bound team invite links (`/invite/:token`) live as SMTP fallback.
   - Admin login URL online; strict `admin_principals` RLS isolation; zero public admin registration.
   - Job-seeker WEB UI disabled; legacy seeker routes redirect to `/download`; SW cache bumped to `fleetwala-static-v3-pilot`.
   - `PAYMENTS_ENABLED=false` enforced across API (`403`), UI, and DB trigger.
3. **Bilingual EN/HI Public Policies & Outside-App Deletion:**
   - Live signed-out routes: `/privacy`, `/terms`, `/refund-policy`, `/delete-account`, `/community-guidelines`, `/support` (v1.1, zero `[OWNER ACTION REQUIRED]` / `DRAFT` markers, founder's refund language).
   - Identical offline EN/HI policies bundled inside `FleetWala-Android` (`1.0.4+5`) before sign-up (`Policies`) and under `Profile → Help & Legal`.
4. **Signed `1.0.4+5` Pilot APK Published & Private Play Package Ready:**
   - Published over HTTPS at `https://fleetwala.app/downloads/FleetWala-1.0.4-pilot.apk` (`200 OK`, `application/vnd.android.package-archive`, `56,026,675` bytes).
   - Separate private Play Store prep bundle in `D:\Downloads\Fleet-Wala-Builder\play-store\` (NOT uploaded).
5. **Verification:**
   - `@workspace/api-server`: 12/12 Postgres tests PASS, build PASS, live `/api/healthz` `200 OK` (`commit: "3a8e8d4"`, `paymentsEnabled: false`), `POST /api/payments/checkout` `403`.
   - `@workspace/fleetwala`: 135/135 tests PASS, clean prod build 0 localhost leaks.
   - `scripts/verify-fw-p16-e2e.mjs`: **`FW_P16_FULL_E2E_PASS`** + **`FW_P16_VERIFY_ONLY_PASS`**.
   - Flutter `1.0.4+5`: 0 analyzer errors, 7/7 tests PASS (`320–430px` + `preview_test.dart`), `apksigner` v2 `true`, secret byte scan 0 leaks.
   - Physical Android device: **`NOT TESTED`** (`adb devices` empty).
   - ConnectOTP live SMS delivery: **`NOT TESTED`** in FW-P16 (no local `sk_live_` key; verify trial/balance/expiry in ConnectOTP dashboard before public SMS promotion).

## Remaining Founder Actions Before Public APK / Play Submission
1. Confirm **Vercel plan eligibility** (Hobby forbids commercial use — upgrade or switch to Render static fallback `SERVE_STATIC_WEB=true` if Hobby).
2. Inspect **ConnectOTP dashboard** (trial expiry, active balance, DLT header, allowed recipients) & test 1 real OTP on approved number.
3. Connect physical Android phone, install `pilot\FleetWala-1.0.4-pilot.apk` (`adb install -r` — do NOT uninstall), test end-to-end on mobile data/Wi-Fi.
4. Configure Custom SMTP (Resend/Brevo) & optional Firebase FCM (`google-services.json`).
5. Add final corporate address & active support mailbox (`support@fleetwala.app`) before public Play submission.
