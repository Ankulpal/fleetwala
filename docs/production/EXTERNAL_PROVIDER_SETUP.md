# FleetWala — External Provider Setup Guide

**Principle:** Zero paid services activated without explicit founder approval. All credentials live in server-side env vars or Supabase Dashboard — never in Git or client bundles.

| Provider / Service | Current Code Status | Current Config Status | Missing / Required Founder Action |
|---|---|---|---|
| **Google OAuth** | PASS (Web PKCE + Android `com.fleetwala.seeker://login-callback/`) | Hosted Supabase configured (`external.google = true`) | Verify Android SHA-1/SHA-256 fingerprints if adding Play App Signing & ensure `com.fleetwala.seeker://login-callback/` is in Supabase Auth Redirect URLs. |
| **SMS OTP (ConnectOTP)** | PASS (`artifacts/api-server/src/lib/sms-provider.ts` + `sms-hook.ts`) | LIVE preprod (`19` trial credits left; allowlist restricted to `+91XXXXXX3186`) | Complete 1 personal OTP delivery test on `+91XXXXXX3186`; buy paid SMS credit pack & register DLT sender header before public launch. |
| **Transactional Email (Custom SMTP)** | PARTIAL (Supabase Auth flows ready; DB stores team invites) | DISABLED (built-in rate-limited Supabase mail only) | Configure Resend / Brevo / Postmark SMTP in Supabase Dashboard -> Auth -> SMTP Settings; set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. |
| **Push Notifications (FCM)** | NOT CONFIGURED (In-app DB notifications active) | Confirmed in FW-P15: zero `google-services.json` in `FleetWala-Android/android/app/`, zero FCM dep in `pubspec.yaml` | Create Firebase project (free Spark tier), download `google-services.json` to `FleetWala-Android/android/app/`, add `firebase_core` + `firebase_messaging`, supply `FCM_PROJECT_ID`, `FCM_CLIENT_EMAIL`, `FCM_PRIVATE_KEY` on server. |
| **File Storage (Supabase Storage)** | PASS (Private bucket `worker-private-documents`, PDF/DOC/DOCX ≤5 MB, signed URLs) | Hosted Supabase bucket exists | Apply migration `036` policy `worker_docs_authorized_employer_read` via Supabase SQL editor so employers can generate short-lived signed URLs for their applicants. |
| **Location & Maps** | PARTIAL (Manual city + locality selection persisted via `SharedPreferences`) | No paid Google Maps API key | Optional: configure `GOOGLE_MAPS_API_KEY` + Android GPS permission (`geolocator`) if distance-in-km calculation is required later. |
| **Payments (Razorpay / Cashfree)** | DISABLED BY DESIGN (`PAYMENTS_ENABLED=false`) | Strictly disabled in API (`403`) & DB trigger | None required at launch. Keep `PAYMENTS_ENABLED=false`. |
| **Error Monitoring (Sentry)** | NOT CONFIGURED (structured Pino logs active on server) | Missing `SENTRY_DSN` | Optional: add `SENTRY_DSN` on Render/Vercel/Android for crash monitoring. |
