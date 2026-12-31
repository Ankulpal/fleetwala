# FleetWala — FW-P16.2 Report (One-Time Live Legacy Pilot Cleanup & Employer Avatar Verification)

**Founder:** Ankul Pal | **Authorization:** One-time historical non-admin pilot cleanup only  
**Hosted Project:** `jigbzsaaowtyaqhreplg` (`ap-northeast-1`, PG 17.12, `ACTIVE_HEALTHY`)  
**Fixed UTC Cutoff:** `2026-12-30T17:45:00Z`  
**Employer Avatar Commit (Already Live):** `02bbd5d6beb3bda8e63b0dbfc40483292ee11c1e` (`https://fleetwala.app`, chunk `index-m9M6idOj.js`)  
**Backup (Private, Outside Git):** `hosted-backups\jigbzsaaowtyaqhreplg\pre-fw-p16-2\` (`schema.sql` `291,935` B, `data.sql` `123,307` B, `auth_snapshot.json` `8,380` B)  
**One-Time Operation Manifest (Private, Outside Git):** `hosted-backups\jigbzsaaowtyaqhreplg\fw-p16-2-manifest\operation-manifest.json` (`status: COMPLETED`)  
**Zero PII / Zero IDs / Zero Credentials:** No user IDs, emails, phone numbers, tokens, or passwords are stored in this report or in Git.

---

## 1. Local Rehearsal vs LIVE Cleanup

| Stage | Target | Result | Evidence |
|---|---|---|---|
| **Backup & Isolated Restore Validation** | `pre-fw-p16-2` → `fw_p16_2_restore_check` | **PASS** | `admin=1`, `employers=1`, `workers=3`, `jobs=1`, `apps=2`, `convs=2`, `msgs=6`, `audit=45` |
| **Disposable-Identity Cleanup + Fresh Re-Registration Rehearsal** | `http://127.0.0.1:54321` (local Docker only) | **PASS** | Exact ID deletes succeeded; `run2` = strict no-op (`0` deleted); disposable admin preserved; governance `audit_log` preserved with `actor_id = null`; fresh signup with exact same email & phone got new user IDs with `0` restored profiles |
| **LIVE One-Time Cleanup (Run 1)** | `jigbzsaaowtyaqhreplg` (official `sb.auth.admin.deleteUser`) | **VERIFIED** | Removed exact `6` old non-admin Auth users + obsolete business rows; `0` errors |
| **LIVE Idempotency Check (Run 2)** | `jigbzsaaowtyaqhreplg` | **VERIFIED (NO-OP)** | Every table delete count = `0`; `authUsersDeleted` = `0` |

## 2. Live Deleted Totals by Role (Exact Manifest IDs Only)
- `EMPLOYER_ONLY`: **`1`** (plus obsolete pilot org, `1` membership, `1` verification review, `1` job, `4` job status history, `2` applications, `7` application status history, `4` candidate invitations)
- `WORKER_ONLY`: **`3`** (plus `2` worker preferences)
- `AUTH_NO_PROFILE`: **`2`**
- **Total Auth Users Deleted:** **`6`**
- **Conversations / Participants / Messages Deleted:** `2` / `4` / `6`
- **Target Notifications / `user_accounts` Deleted:** `24` / `6`
- **Governance `audit_log` Rows Preserved:** `45` total (`actor_id` nullified ONLY on `28` target-actor rows; all `8` admin-actor rows untouched)
- **Storage Objects Deleted:** `0` (`0` existed)

## 3. Remaining Old Jobs & Admin Preservation
- **Remaining Old Pilot Jobs:** **`0`** (anon `get_public_published_jobs` returns `0` rows)
- **Remaining Non-Admin Users:** **`0`**
- **Remaining `auth.users` Total:** **`1`** (exact same original Admin Auth user ID)
- **Admin Preservation Confirmed:** `admin_user_id_unchanged: true`, `admin_identities_unchanged: true` (`2` linked identities: `["email", "google"]`), `admin_principals_count: 1`, `user_accounts_admin_present: true`
- **Newer Records After Cutoff (`2026-12-30T17:45:00Z`):** `0` existed before cleanup; `0` touched
- **Admin Route:** `https://fleetwala.app/operations/console` (`HTTP 200`, `Cache-Control: no-store, private`, `X-Robots-Tag: noindex, nofollow`, `HSTS`)
- **Payments:** `PAYMENTS_ENABLED=false` remains strictly enforced (zero payment providers enabled; no dummy job left on live platform)

## 4. Fresh-Signup Proof
- **Isolated Local Rehearsal Proof:** Re-registering with the exact previously deleted email & phone created fresh user IDs (`!==` old IDs) with `0` restored worker profiles or employer org memberships.
- **Live Auth Readiness Proof (`https://jigbzsaaowtyaqhreplg.supabase.co/auth/v1/settings`):** `HTTP 200`, `disable_signup: false`, `email_enabled: true`, `google_enabled: true`, `phone_enabled: true`. No dummy signup accounts were created on live.

## 5. Employer Avatar (`02bbd5d6beb3bda8e63b0dbfc40483292ee11c1e`) Verification
- **Production URL:** `https://fleetwala.app` (already live in bundle `/assets/index-m9M6idOj.js` — `googleusercontent`, `#f5d87d`, and `no-referrer` verified present; `workspace.tsx` untouched)
- **Checks Passed:**
  - `git merge --ff-only origin/fleetwala-v2-delivery-rebuild` → `02bbd5d6beb3bda8e63b0dbfc40483292ee11c1e`
  - `corepack pnpm run typecheck`: **PASS**
  - `corepack pnpm run build`: **PASS** (`index-BMIhw2kR.js`)
  - `predeployment-audit.test.ts` (incl. new test #11 for employer avatar invariants, company blue icon unchanged, admin avatar unchanged): **11/11 PASS**
- **Issues Found During Local Browser Smoke Test:**
  1. Genuine dev-mode bug fixed in `artifacts/fleetwala/src/App.tsx`: `const AdminSeekers = lazy(...)` and `AdminSettings` were declared before `import { lazy } from 'react'`, causing `ReferenceError` in Vite dev server. Moved cleanly below `AdminSupport` (+2/-2 lines).
  2. Minor pre-existing console warning noted on `/login`: `<Wordmark>` wraps `<FleetWalaWordmark>` (which contains an `<a>`) inside another `<Link>` (nested `<a>` warning in dev mode; left unedited as outside FW-P16.2 avatar scope).
  3. **BLOCKED (Honest Marking):** Interactive authenticated browser smoke test on `http://127.0.0.1:5196` (Employer A broken-photo fallback, Employer B account switch, Admin `/operations/console` visual check, `360/768/1440px` live screenshots) could not complete because the built-in AUIT webview runner timed out (`1m0s`) after form interaction.
  4. **NOTE (Temporary Edge 429):** Live `api.fleetwala.app/api/billing/status` returned `429 Too Many Requests` during the second spot-check (Render shared free-tier rate limit; code-level `PAYMENTS_ENABLED=false` guard and FW-P16.1 verified `200`/`403` remain intact).
