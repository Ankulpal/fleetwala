# FleetWala — Production Readiness Report (FW-P15)

**Date:** 2026-12-30  
**Founder:** Ankul Pal  
**Final Decision:** **HOLD (Public Commercial Launch)** / **READY (Private Staging, Hosted Migration Approval & USB Phone Testing)**

## Major FW-P15 Milestones Proven
- **Backend PostgreSQL Test #4 PASSED:** `@workspace/api-server` is now **12/12 PASS (0 failed, 0 skipped)**!
- **Migrations `035` & `036` Proven Locally:** Both applied cleanly (`EXIT=0`), `036` idempotency verified, zero data loss, and 2 real SQL/Storage bugs caught & fixed (`FW-BUG-012` 6-arg `report_entity`, `FW-BUG-013` `SECURITY DEFINER` `can_employer_read_worker_document`).
- **Real 14-Step Cross-Platform E2E + Service Restart Persistence PASSED:** `E2E_EXIT=0` & `VERIFY_EXIT=0` after restarting BOTH the API server AND `supabase_db_local-supabase`.
- **Payments Disabled Verified Across All 3 Layers:** API `GET /api/billing/status` (`free_access`), `POST /api/payments/checkout` (`403 PAYMENTS_DISABLED`), UI (`Free Launch Access`), DB trigger (`PAYMENTS_DISABLED`, `42501`).
- **`FW-BUG-009` Permanently Fixed:** `[FW-BUILD-GUARD]` blocked `localhost:5000`; clean production web build produced **0 localhost leaks** and embedded `https://api.fleetwala.app`.
- **Live Figma MCP Verified:** Authenticated as `Ankul Pal`; inspected screenshots of all 3 official Figma designs (`2:2`, `2:8`, `1:7`, `10:3`).
- **Production Domains Verified:** `fleetwala.app` (Vercel `200`), `www.fleetwala.app` (`308` redirect), `api.fleetwala.app` (Render CNAME). Removed unowned `staging.fleetwala.com` from `.env.example`.

## Remaining Blockers Before Public Launch (`HOLD`)
1. **Physical Android device testing** (`adb devices` empty — no phone attached; rebuild `1.0.3+4` APK via hardened `build-release.ps1` to pick up `FW-BUG-012`/`014` RPC param fixes first).
2. **Apply migrations `035` & `036` to hosted Supabase** (`jigbzsaaowtyaqhreplg`) following the backup/restore/rollback plan in `DATABASE_STATUS.md` (requires founder approval).
3. **External provider credentials:** Custom SMTP (`SMTP_HOST/USER/PASS`), Firebase FCM (`google-services.json` + server creds), ConnectOTP paid SMS credit pack + DLT header, and 1 owner OTP test on `+91XXXXXX3186`.
4. **Render API stability:** `api.fleetwala.app` returned `429` / cold-start timeout during read-only probes (Render free plan sleeps when idle — consider always-on tier before public traffic).
