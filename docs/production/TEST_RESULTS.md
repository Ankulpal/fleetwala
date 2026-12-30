# FleetWala — Test Results (FW-P15 Updated)

**Date:** 2026-12-30  
**Environment:** Windows PowerShell 5.1, Docker `29.10.2`, local Supabase PostgreSQL `17.12.0.012` (`127.0.0.1:54322`), Node `v22.24.0`, Flutter `3.47+`.

| Suite | Target / Evidence | Passed | Failed | Skipped | Status |
|---|---|---|---|---|---|
| Backend Unit + Billing + **Postgres Test #4** | `@workspace/api-server` `pnpm run test` (`DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres`) | **12** | **0** | **0** | **PASS (100%)** |
| Backend Production Build & Smoke Check | `dist/index.mjs` (`1.9mb`), `:5098` & `:5099` (`healthz`, `billing/status`, `checkout 403`) | 3 | 0 | 0 | **PASS** |
| Web Typecheck & Unit/RLS Tests | `@workspace/fleetwala` (`tsc --noEmit` + `tsx --test`, incl. test #9 `FW-BUG-009`) | **134** | **0** | **0** | **PASS (100%)** |
| FW-BUG-009 Build Guard Rejection | `vite build` with `VITE_API_BASE_URL=http://localhost:5000` | 1 | 0 | 0 | **PASS** (exit `1`, `[FW-BUILD-GUARD]`) |
| Clean Production Web Build | `vite build` w/ hosted env vars (`https://api.fleetwala.app`, `VITE_ISOLATED_LOCAL_ONLY=false`) | 1 | 0 | 0 | **PASS** (0 localhost matches, 1 `api.fleetwala.app`) |
| Migration `035` Isolated Local Apply | `supabase/migrations/035_android_worker_sessions.sql` | 1 | 0 | 0 | **PASS (`EXIT=0`)** |
| Migration `036` Apply + Idempotency + SQL Test | `036_production_hardening_payments_off_and_workflows.sql` + `tests/036_production_hardening.sql` | 3 | 0 | 0 | **PASS (`EXIT=0` x3)** |
| **14-Step Cross-Platform E2E (Local)** | `scripts/verify-fw-p15-e2e.mjs` (Auth, Mobile Guard, Profile, Verify, Job, Approve, Discover, PDF Upload, Apply, Dup Guard, Signed Resume URL, Note, Shortlist, Interview Schedule/Reschedule/Accept, Chat, Hire, Admin Analytics, Payments API+DB) | **14** | **0** | **0** | **PASS (`E2E_EXIT=0`)** |
| **Post-Restart Persistence Check** | Restarted API server + `docker restart supabase_db_local-supabase`, ran `--verify-only` | 1 | 0 | 0 | **PASS (`VERIFY_EXIT=0`)** |
| Browser Visual Verification | `http://127.0.0.1:5196/employer` & `/admin` (`768 / 1280 / 1440px`) | 7 | 0 | 0 | **PASS** (0 console errors) |
| Live Figma MCP Audit | `vFGnheabQSBgC9GSLDgp7E` (`2:2`, `2:8`), `8k4ioC6xQ1jA6XYDfrYqTK` (`1:7`, `10:3`) | 4 | 0 | 0 | **PASS** (3 intentional deltas documented) |
| Android Widget & Preview Tests | `widget_test.dart` (`320–430px`) + `preview_test.dart` | 8 | 0 | 0 | **PASS** (re-running post RPC param fix) |
| Android Signed Build (`1.0.3+4`) | `FleetWala-1.0.3.apk` (53.2 MB) & `FleetWala-1.0.3.aab` (52.5 MB) — *needs rebuild for `FW-BUG-012`/`014` RPC param fixes* | 2 | 0 | 0 | **PARTIAL (rebuild recommended)** |
| Physical Android Device (`adb devices`) | `adb.exe devices -l` | 0 | 0 | 0 | **NOT TESTED (no phone connected)** |
| Hosted Migration `035`/`036` & Live SMS | `jigbzsaaowtyaqhreplg` / `+91XXXXXX3186` | 0 | 0 | 0 | **NOT TESTED (founder approval required)** |
