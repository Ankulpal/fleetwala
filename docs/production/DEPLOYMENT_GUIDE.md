# FleetWala — Production Deployment Guide (FW-P15 Updated)

> **Safety:** Do NOT deploy publicly, push to GitHub, or modify live Supabase without separate founder authorization.

## Verified Production Domain Ownership (FW-P15 DNS Check)
| Domain | DNS Record | HTTP Check | Owned / Active |
|---|---|---|---|
| `fleetwala.app` | `A 216.198.79.1` | `200 Server=Vercel` (`bom1`) | **YES (Vercel Production)** |
| `www.fleetwala.app` | `CNAME f7bce088b40604ac.vercel-dns-017.com` | `308 Permanent Redirect` → `fleetwala.app` | **YES (Vercel Redirect)** |
| `api.fleetwala.app` | `CNAME fleetwala.onrender.com` | Render free tier (saw `429` / cold-start timeout in probe) | **YES (Render API)** |
| `fleetwala.com` | SOA only (not FleetWala hosting) | Do NOT use | **NO — removed from configs** |
| `staging.fleetwala.com` | No DNS record | Do NOT use | **NO — removed from `.env.example`** |

## 1. Backend API (Render — `api.fleetwala.app`)
- Updated `render.yaml` now locks `PAYMENTS_ENABLED: "false"`.
- Build: `corepack enable && corepack pnpm install --frozen-lockfile && corepack pnpm --filter @workspace/api-server run build`
- Start: `corepack pnpm --filter @workspace/api-server run start`
- Verify after deploy: `GET /api/healthz` (`paymentsEnabled: false`), `GET /api/billing/status` (`mode: "free_access"`), `POST /api/payments/checkout` (`403`).

## 2. Frontend Web (Vercel — `fleetwala.app`)
- `FW-BUG-009` permanently fixed: `vite.config.ts` ignores `.env.local` on production `vite build`, prioritizes `process.env`, defines BOTH `VITE_API_BASE_URL` and `VITE_API_URL`, and throws `[FW-BUILD-GUARD]` if any URL points to `localhost`/`127.0.0.1` or `VITE_ISOLATED_LOCAL_ONLY=true`.
- Required Vercel Env Vars:
  - `VITE_SUPABASE_URL=https://jigbzsaaowtyaqhreplg.supabase.co`
  - `VITE_SUPABASE_PUBLISHABLE_KEY=<sb_publishable_...>`
  - `VITE_API_BASE_URL=https://api.fleetwala.app`
  - `VITE_API_URL=https://api.fleetwala.app`
  - `VITE_ENABLE_LIVE=true`
  - `VITE_ISOLATED_LOCAL_ONLY=false`
  - `VITE_PAYMENTS_ENABLED=false`

## 3. Database (Hosted Supabase `jigbzsaaowtyaqhreplg`)
- Follow the exact backup → restore check → transactional `035`/`036` apply → SQL verification → rollback procedure in `DATABASE_STATUS.md`.

## 4. Android Release (`com.fleetwala.seeker`, v1.0.3+4)
- `build-release.ps1` now validates `android-tools\app.json` (blocks `localhost`/`127.0.0.1` and `service_role`/`eyJ` keys) and writes versioned outputs (`FleetWala-1.0.3.apk` / `FleetWala-1.0.3.aab`).
- **Note:** Rebuild APK/AAB via `./build-release.ps1` before final phone testing so the FW-P15 RPC param fixes (`p_worker_note` in `feed.dart`, `p_employer_id`/`p_reported_user_id` in `safety.dart`) are included in the signed binary.
