# FleetWala — Backend API Status

**Server:** `@workspace/api-server` (Express 5.3.0, TypeScript, Pino, CORS allowlist, security headers, IP rate limit 120 req/min)  
**Build Artifact:** `D:\Downloads\Fleet-Wala-Builder\Fleet-Wala-Builder\artifacts\api-server\dist\index.mjs` (`1.9mb`, compiled cleanly)

| Endpoint | Method | Auth / Guard | Behavior | Status |
|---|---|---|---|---|
| `/api/healthz` | GET | Public | Returns `{ status: "ok", release: "fleetwala-v2", commit, paymentsEnabled: false, timestamp }`. Verified live on `127.0.0.1:5099`. | PASS |
| `/api/auth/capabilities` | GET | Public | Returns `{ phoneAuthEnabled, mode, provider, simulated, otpLength, resendCooldownSeconds, paymentsEnabled }`. No secrets exposed. | PASS |
| `/api/auth/sms-hook` | POST | Standard Webhooks HMAC-SHA256 | Rejects unsigned requests (`401`). Checks preprod allowlist BEFORE quota. Persistent Postgres rate limit & cumulative cap. Single-attempt dispatch (no paid retries). OTP masked in logs. | PASS |
| `/api/billing/status` | GET | Public | Returns `{ paymentsEnabled: false, mode: "free_access", checkoutEnabled: false, subscriptionsEnabled: false, invoicesEnabled: false, paidJobPostingRequired: false, automaticChargesEnabled: false, backgroundBillingEnabled: false, message }`. Verified `200` locally. | PASS |
| `/api/billing/checkout` | ALL | `PAYMENTS_ENABLED` flag | Unconditionally returns `403 { code: "PAYMENTS_DISABLED", paymentsEnabled: false }`. Even if enabled without gateway config, fails closed `503`. Verified `403` locally. | PASS |
| `/api/billing/subscribe` | ALL | `PAYMENTS_ENABLED` flag | Returns `403 PAYMENTS_DISABLED`. | PASS |
| `/api/billing/orders` / `/*splat` | ALL | `PAYMENTS_ENABLED` flag | Returns `403 PAYMENTS_DISABLED`. | PASS |
| `/api/billing/invoices` / `/*splat` | ALL | `PAYMENTS_ENABLED` flag | Returns `403 PAYMENTS_DISABLED`. | PASS |
| `/api/billing/webhook` | ALL | `PAYMENTS_ENABLED` flag | Returns `403 PAYMENTS_DISABLED`. | PASS |
| `/api/payments` / `/*splat` | ALL | `PAYMENTS_ENABLED` flag | Returns `403 PAYMENTS_DISABLED`. | PASS |

## Security Controls Verified
- `x-powered-by` disabled; `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy`; `Permissions-Policy`; `HSTS` in production.
- Express JSON body limit `100kb` with `rawBody` capture for HMAC verification.
- CORS restricted to `CORS_ORIGIN` allowlist.
- `PAYMENTS_ENABLED` strictly defaults to `false` unless `env.PAYMENTS_ENABLED === "true"`.
- **FW-P15 Verified:** `@workspace/api-server` tests **12/12 PASS (0 failed, 0 skipped)** including live PostgreSQL rate-limit/replay persistence Test #4 against `127.0.0.1:54322`.
- **Hosted Probe Note:** `api.fleetwala.app` CNAMEs to `fleetwala.onrender.com` (Render free plan returned `429`/cold-start timeout during read-only probes — upgrade to always-on tier before public launch).
