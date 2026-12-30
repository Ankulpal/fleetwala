# FleetWala — Test Results Summary (FW-P16)

| Suite | Environment | Result | Evidence |
|---|---|---|---|
| Backend API (`@workspace/api-server`) | Local PG17 (`127.0.0.1:54322`) | **PASS (12/12, 0 skipped)** | `typecheck` + `test` + `build` (`dist/index.mjs 1.9mb`) |
| Web Frontend (`@workspace/fleetwala`) | Isolated + Local PG17 | **PASS (135/135, 0 failed)** | `typecheck` + `test` + clean Vite build (`0` localhost leaks) |
| Migration Rehearsal (`035`–`037`) | Restored hosted copy (`fw_restore_rehearsal`) | **PASS** | `REHEARSAL_FULL_PASS`, 100% row counts preserved |
| Hosted Migration Sync (`001`–`040`) | Hosted Supabase `jigbzsaaowtyaqhreplg` | **PASS** | `supabase migration list` matched `001`–`040`; anon probes `200/401/401/404` |
| Extended FW-P16 E2E (`verify-fw-p16-e2e.mjs`) | Local PG17 + API `:5098` | **PASS (`E2E_EXIT=0`, `VERIFY_EXIT=0`)** | 2 managers (invite link security), cross-company isolation, reject/resubmit/approve/pause/resume, resume signed URL, dup idempotency, shortlist, interview, chat, block, 6-arg report, ticket+reply, hire, withdrawal, self-deletion, outside-app anon deletion, `PAYMENTS_DISABLED` |
| Flutter Analyze & Widget Tests (`1.0.4+5`) | Windows host | **PASS (7/7, 0 errors)** | `320/360/390/412/430px` + `preview_test.dart` (3 upstream SDK infos only) |
| Signed APK / AAB Verification (`1.0.4+5`) | `apksigner` / `aapt2` / byte scan | **PASS** | Scheme v2 `true`, `com.fleetwala.seeker`, `versionCode=5`, `INTERNET` only, 0 secret/localhost leaks |
| Live Vercel HTTPS (`fleetwala.app`) | External HTTPS | **PASS** | All 13 routes `200 OK`; APK `200 OK`, `56,026,675` B, `application/vnd.android.package-archive` |
| Live Render HTTPS (`api.fleetwala.app`) | External HTTPS | **PASS** | `/api/healthz` `200` (`commit: "3a8e8d4"`, `paymentsEnabled: false`), `/api/auth/capabilities` `200`, `/api/billing/status` `200`, `POST /api/payments/checkout` `403` |
| Live Browser Responsive Verification | `browser` subagent | **IN PROGRESS** | Checking `360/768/1280/1440px` across `/download`, `/login`, `/signup`, policies & redirects |
| Physical Android Device Test | ADB | **`NOT TESTED`** | `adb devices` returned empty |
| Live ConnectOTP SMS Receipt | Live provider | **`NOT TESTED`** | No local `sk_live_` key; dashboard check required |
