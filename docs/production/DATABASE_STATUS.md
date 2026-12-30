# FleetWala — Database Status & Migration Log (FW-P16 Complete)

**Engine:** PostgreSQL 17 (Hosted Supabase `jigbzsaaowtyaqhreplg`, PG 17.12, `ap-northeast-1` | Isolated Local `127.0.0.1:54322`)  
**Policy:** Strictly additive, forward-only, non-destructive migrations. Full backup & restore rehearsal verified prior to hosted writes.

## Migration Status (001–040 ALL SYNCED)
| Migration | Hosted (`jigbzsaaowtyaqhreplg`) | Local PG17 | Purpose |
|---|---|---|---|
| `001`–`034` | APPLIED | APPLIED | Base schema, RLS, V2 taxonomy, SMS limits (`030`), mandatory verified mobile (`031`), preprod isolation (`032`), cumulative SMS cap (`033`), anon revoke (`034`). |
| `035_android_worker_sessions.sql` | **APPLIED (FW-P16)** | PASS | Scoped Android worker PKCE session table (`fleet_mobile.android_logins`) & `is_android_worker_session()`. |
| `036_production_hardening_payments_off_and_workflows.sql` | **APPLIED (FW-P16)** | PASS | `PAYMENTS_DISABLED` DB trigger on `payment_orders`, employer notes/saved candidates/resume signed-URL helper (`can_employer_read_worker_document`), team invites, ticket replies, reschedule interview, block conversation, Android parity. |
| `037_pilot_access_invites_and_deletion.sql` | **APPLIED (FW-P16)** | PASS | Reversible `restricted_mode = false` for pilot (retaining allowlist table & all RLS guards), single-use expiring SHA-256-hashed org-bound team invite links, `public_deletion_requests` + masked outside-app `submit_account_deletion_request` + `execute_self_account_deletion` + admin RPCs. |
| `038_fix_037_variable_conflicts.sql` | **APPLIED (FW-P16)** | PASS | Fixed `FW-BUG-015`: `#variable_conflict use_column` + explicit constraint target inside `accept_employer_team_invitation`. |
| `039_fix_self_deletion_status_column.sql` | **APPLIED (FW-P16)** | PASS | Fixed `FW-BUG-016`: `job_applications.status` (not `state`) inside `execute_self_account_deletion`. |
| `040_fix_self_deletion_var_conflict.sql` | **APPLIED (FW-P16)** | PASS | Fixed `FW-BUG-016b`: `#variable_conflict use_column` inside `execute_self_account_deletion`. |

## Pre-Migration Backup & Full-Fidelity Restore Rehearsal (FW-P16)
- **Protected Backup (outside Git):** `D:\Downloads\Fleet-Wala-Builder\hosted-backups\jigbzsaaowtyaqhreplg\pre-fw-p16\`
  - `schema.sql`: `233,727` bytes
  - `data.sql`: `113,631` bytes
- **Isolated Rehearsal (`fw_restore_rehearsal`, dropped after check):** `REHEARSAL_FULL_PASS`
  - Pre- vs post-migration counts matched 100%: `auth_users=7`, `workers=3`, `employers=1`, `jobs=1`, `job_applications=2`, `audit_log=45`, `billing_enabled=false`, `restricted_mode=true -> false`.
  - Both `supabase/tests/036_production_hardening.sql` and `supabase/tests/037_pilot_readiness.sql` passed on the restored copy.

## Post-Migration Hosted Security Probes (Read-Only Anon)
- `GET /rest/v1/rpc/get_public_published_jobs_v2` → `200` (pilot job discovery active for Android)
- `GET /rest/v1/public_deletion_requests?select=id` → `401` (anon SELECT blocked)
- `POST /rest/v1/rpc/admin_list_deletion_requests` → `401` (anon blocked)
- `POST /rest/v1/rpc/create_employer_team_invitation_link` → `404` (hidden / revoked from anon)

## Rollback Plan (Non-Destructive)
- To re-lock pre-production instantly without losing any data:
  `UPDATE public.preproduction_access_settings SET restricted_mode = true, updated_at = now() WHERE singleton = true;`
- Keep `billing_settings.enabled = false` and `trg_enforce_payments_disabled_on_orders` active.
- Do NOT drop `employer_invitations`, `support_ticket_replies`, or `public_deletion_requests` if they contain real rows.
