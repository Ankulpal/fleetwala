# FleetWala — FW-P16.1 Execution Status & Evidence

**Founder:** Ankul Pal | **Support:** `ankulpal983@gmail.com`  
**UTC Cutoff Recorded:** `2026-12-30T17:45:00Z`  
**Baseline Commit:** `97e839c` → **Deployed Commit:** `aeb75cb` (`origin/fleetwala-v2-delivery-rebuild`)  
**Hosted Supabase:** `jigbzsaaowtyaqhreplg` (`001`–`041` ALL SYNCED)  
**Live Public Website:** Vercel `fleetwala1` (`https://fleetwala.app` — **`LIVE`**)  
**Live API:** Render `fleetwala` (`https://api.fleetwala.app` — **`LIVE`**, `paymentsEnabled: false`, `POST /api/payments/checkout` → `403`)  
**Default Public APK (Preserved per Section 10):** `FleetWala-1.0.4-pilot.apk` (`1.0.4+5`, `56,026,675` B, SHA-256 `c489780363704029f32bba16326660e8e48d55535abda81dd1747847b585c49c`)  
**New Controlled-Test Candidate APK:** `D:\Downloads\Fleet-Wala-Builder\pilot\FleetWala-1.0.5-pilot.apk` (`1.0.5+6`, `56,157,987` B / `53.56 MB`, SHA-256 `438cc9fb01fe75c10f03c878e6eb19be63178b98512067694849eeda7fde0f61`, Cert SHA-256 `6cea218d88e270387065a66ec3d8a7155cd0a26b04a8e90130dc14a8c39dc1fc`)  
**Play Store / AAB:** Strictly untouched (private only in `D:\Downloads\Fleet-Wala-Builder\play-store\`)  
**Backups (Private, Outside Git):** `hosted-backups\jigbzsaaowtyaqhreplg\pre-fw-p16\` + `pre-fw-p16-1\` (`schema.sql` `285,597` B, `data.sql` `115,767` B)

## Task Tracker
| # | Workstream | Status | Evidence |
|---|---|---|---|
| 1 | Baseline timings & redacted pilot inventory (`pre-fw-p16-1`) | **VERIFIED** | Backup complete; `auth_users=7`, `admin=1`, `employers=1`, `workers=3`, `jobs=1`, `apps=2`, `convs=2`, `msgs=6`, `docs=0`, `tickets=0`, `reports=0`; roles: `ADMIN=1`, `EMPLOYER_ONLY=1`, `WORKER_ONLY=3`, `AUTH_NO_PROFILE=2` |
| 2 | Exact FW brand artwork + studio 3D hero + ISO 18004 QR SVG + `ankulpal983@gmail.com` | **LIVE** | Derived from `android/app/src/main/res/drawable/fleetwala.xml`; `hero/fleetwala-hero-3d.jpg` (336 KB); `downloads/download-qr.svg` (5.9 KB); `mailto:ankulpal983@gmail.com` verified across public/auth/legal/Android surfaces |
| 3 | Premium white `/` EN/HI landing page + updated `/download` + zero-idle APIs | **LIVE** | `home-*.js` 7.33 kB gzip; **0** requests to `api.fleetwala.app` or `supabase.co` over 75+ sec idle on `/`; 0 overflow across `320/360/390/430/768/1280/1440 px` |
| 4 | Migration `041` (consented résumé snapshot + perf indexes) + Employer/Admin query dedupe + Résumé View/Download UX | **LIVE** | Pushed to hosted `jigbzsaaowtyaqhreplg` (`001`–`041` matched); SQL test PASS; unconditional `refetchInterval: 60000` removed; `useEmployer()` shares React Query caches; sandboxed PDF preview & Download résumé + "No résumé shared" state |
| 5 | Protected admin URL migration `/admin` → `/operations/console` | **LIVE** | `/operations/console` returns `Cache-Control: no-store, private` + `X-Robots-Tag: noindex, nofollow`; `/admin` returns neutral 404 with 0 mentions of `/operations/console`; `robots.txt` disallows `/operations/`; 0 admin links in `home.tsx`, `download.tsx`, `sitemap.xml` |
| 6 | Android `1.0.5+6` skeletons, 300ms debounced search, 60s tab cache, Undo unsave, consented résumé apply | **PARTIAL** (Built/Signed; **NOT TESTED** on physical phone) | `flutter analyze` 0 errors, `flutter test` 7/7 PASS (`320–430px`), signed `FleetWala-1.0.5-pilot.apk` matches cert `6cea218d...`, `INTERNET` only; kept `1.0.4` as public default per Section 10 |
| 7 | One-time old pilot data cleanup audit & isolated rehearsal (Section 09) | **HOLD (Live)** / **VERIFIED (Rehearsal)** | Isolated `fw_cleanup_rehearsal` from `pre-fw-p16-1` committed cleanly with full FK order (`ADMIN=1`, all business rows `0`, `ORPHAN_APPS=0`). Live Auth deletion on **HOLD** due to 2 ambiguous `AUTH_NO_PROFILE` rows + no local `service_role` key |
| 8 | Tests, deploy, live HTTPS & browser verification | **VERIFIED** | Web `typecheck` PASS; `135/135` tests + audit test #10 PASS (`10/10`); API server `12/12` PASS; all 17 live HTTPS routes `200`; `browser` subagent visual/network audit PASS |

## Before vs After Live Timings (3 Runs Each)
- **Before (FW-P16 baseline):**
  - `RUN 1`: home `200 5252B 0.197s` | download `200 5252B 0.566s` | api `429 18B 0.744s`
  - `RUN 2`: home `200 5252B 0.331s` | download `200 5252B 0.237s` | api `429 5075B 0.298s`
  - `RUN 3`: home `200 5252B 0.287s` | download `200 5252B 0.371s` | api `429 5076B 0.270s`
- **After (FW-P16.1 deploy `aeb75cb`):**
  - `RUN 1`: home `200 5461B 1.531s` | download `200 5461B 2.678s` | api `200 148B 1.350s` *(cold edge)*
  - `RUN 2`: home `200 5461B 0.566s` | download `200 5461B 0.310s` | api `200 148B 0.377s`
  - `RUN 3`: home `200 5461B 0.918s` | download `200 5461B 0.313s` | api `200 148B 0.273s`
  - **Signed-out idle API calls (75+ sec on `/`):** **`0`** (`16` initial static/manifest requests only).

## Release Decisions
- **Public Website (`https://fleetwala.app`):** **LIVE & VERIFIED**
- **New Android Pilot (`1.0.5+6`):** **BUILT & SIGNED — CONTROLLED-TEST CANDIDATE** (`1.0.4` remains public default until physical device validation)
- **Live Pilot Data Cleanup:** **HOLD / BLOCKED** (rehearsal verified; requires founder decision on 2 `AUTH_NO_PROFILE` rows + authenticated Supabase Admin action)
