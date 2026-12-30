# FleetWala — Security & Privacy Review (FW-P16)

- **Payments Strictly Disabled:** Verified across Render API (`GET /api/billing/status` → `free_access`, `POST /api/payments/checkout` → `403 PAYMENTS_DISABLED`), UI, and PostgreSQL trigger (`trg_enforce_payments_disabled_on_orders`).
- **Role Isolation & RLS:**
  - `admin_principals` strictly isolates Admin routes & RPCs; zero public admin registration.
  - Mandatory `+91` mobile verification enforced on UI and DB for ALL employers (including Google OAuth).
  - Single-use expiring SHA-256-hashed org-bound invite links (`create_employer_team_invitation_link` / `accept_employer_team_invitation` / `revoke_employer_team_invitation`): blocks owner/admin self-escalation, wrong email, unverified mobile, and token replay. Verified in `FW_P16_FULL_E2E_PASS`.
  - Cross-company isolation & private resume signed URLs verified (`can_employer_read_worker_document`).
  - `public_deletion_requests` revokes `SELECT` from `anon` (`401` verified live on hosted Supabase). Outside-app intake masks phone/email identifiers before returning a tracking code (`FW-DEL-...`).
- **Binary & Build Security:**
  - `FleetWala-1.0.4-pilot.apk` (`53.43 MB`): Scheme v2 `true`, ONLY `INTERNET` (+ `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`) permissions, zero `localhost`/`127.0.0.1`/`sk_live_`/`sk_test_`/`service_role_key` leaks.
  - `upload.jks`, `upload.password`, `.env.local`, `hosted-backups/`, and `play-store/` AAB are NOT committed to Git.
  - Web build `[FW-BUILD-GUARD]` active; `0` localhost leaks in `dist/public`.
  - Service worker bumped to `fleetwala-static-v3-pilot`, excluding `/download` APKs and all private routes.
  - `robots.txt` & `sitemap.xml` expose ONLY intended public pages (`/download`, 6 policies); disallow `/admin`, `/employer`, `/auth/`, `/onboarding/`, `/invite/`.
