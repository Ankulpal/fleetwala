# FleetWala — FW-P16.1 Execution Status & Checkpoints

**Founder:** Ankul Pal | **Support:** `ankulpal983@gmail.com`  
**UTC Cutoff Recorded:** `2026-12-30T17:45:00Z`  
**Baseline Commit:** `97e839c` (`origin/fleetwala-v2-delivery-rebuild`)  
**Hosted Supabase:** `jigbzsaaowtyaqhreplg` (`001`–`040` applied at start; `041` planned)  
**Web / APK Host:** Vercel `fleetwala1` (`https://fleetwala.app`)  
**API Host:** Render `fleetwala` (`https://api.fleetwala.app`)  
**Current Public APK (Preserved):** `FleetWala-1.0.4-pilot.apk` (`1.0.4+5`, `56,026,675` B, SHA-256 `c489780363704029f32bba16326660e8e48d55535abda81dd1747847b585c49c`)  
**Rollback Target:** Commit `97e839c` | Backup `hosted-backups/jigbzsaaowtyaqhreplg/pre-fw-p16/` (+ `pre-fw-p16-1/` before cleanup audit)

## Task Tracker
| # | Workstream | Status | Notes / Evidence |
|---|---|---|---|
| 1 | Baseline & redacted pilot inventory | IN PROGRESS | Recording live timings + exact role counts |
| 2 | Exact FW brand artwork + studio 3D hero + real QR SVG + `ankulpal983@gmail.com` | IN PROGRESS | Derived from `android/app/src/main/res/drawable/fleetwala.xml` |
| 3 | Premium white `/` landing page + updated `/download` + zero-idle APIs | PENDING | Static signed-out shell, EN/HI, `<details>` SHA-256, zero admin links |
| 4 | Migration `041` (consented résumé snapshot + perf indexes) + Employer/Admin query dedupe + Résumé View/Download UX | PENDING | Safe forward-only migration |
| 5 | Protected admin URL migration `/admin` → `/operations/console` | PENDING | Verified before retiring `/admin` with neutral 404 |
| 6 | Android `1.0.5+6` skeletons, 300ms debounced search, tab cache, consented résumé apply | PENDING | Keep `1.0.4` public default if no physical device attached |
| 7 | One-time old pilot data cleanup audit & isolated rehearsal (Section 09) | PENDING | Fixed cutoff `2026-12-30T17:45:00Z`; HOLD destructive Auth delete if unverified |
| 8 | Full QA, deploy, live HTTPS/browser check (`320–1440px`), Hindi report | PENDING | `PAYMENTS_ENABLED=false`, zero Play Store touch |
