# FleetWala — CTO Continuity Log (FW-P16 COMPLETE)

**Founder:** Ankul Pal | **Commit:** `3a8e8d4` (`origin/fleetwala-v2-delivery-rebuild`)  
**Hosted Supabase:** `jigbzsaaowtyaqhreplg` (PG 17.12, `ap-northeast-1`, migrations **`001`–`040` ALL SYNCED**)  
**Live Web & Pilot APK:** Vercel `fleetwala1` (`https://fleetwala.app`, commit `3a8e8d4` LIVE)  
**Live Backend API:** Render `fleetwala` (`https://api.fleetwala.app`, commit `3a8e8d4` LIVE, `paymentsEnabled: false`)  
**Android Pilot APK:** `D:\Downloads\Fleet-Wala-Builder\pilot\FleetWala-1.0.4-pilot.apk` (`1.0.4+5`, `56,026,675` bytes, `53.43 MB`, SHA-256 `c489780363704029f32bba16326660e8e48d55535abda81dd1747847b585c49c`)  
**Private Play Store AAB:** `D:\Downloads\Fleet-Wala-Builder\play-store\FleetWala-1.0.4-play.aab` (`42,611,763` bytes, `40.64 MB`, SHA-256 `a793205be3bbf90cc29db86e46c32d4be2e0f9a2100cb4989615ac95b125b6f8` — PRIVATE ONLY)  
**Last Updated:** 2026-12-30  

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
