# FleetWala — External Provider Setup Guide (FW-P16 Updated)

**Principle:** Zero paid services activated without explicit founder approval. All credentials live in server-side env vars or Supabase Dashboard — never in Git or client bundles.

| Provider / Service | Current Code Status | Current Config / Live Status (FW-P16) | Missing / Required Founder Action |
|---|---|---|---|
| **Google OAuth** | PASS (Web PKCE + Android `com.fleetwala.seeker://login-callback/`) | Hosted Supabase `external.google = true` | Confirm Android cert SHA-1 (`68:cf:6d:d3:d3:e9:0d:8f:37:de:b0:ed:b5:97:00:e9:0f:d5:15:6c`) if configuring Google Cloud Android client / Play App Signing. |
| **SMS OTP (ConnectOTP)** | PASS (`sms-provider.ts` + `sms-hook.ts`) | **NOT TESTED in FW-P16** (no local `sk_live_` key; Render previously held preprod trial key — stale count of `19` credits NOT treated as proof of active balance or expiry!) | Open ConnectOTP dashboard to verify real trial expiry, active credit balance, DLT sender/template approval, and allowed recipients. Complete 1 real OTP test on approved test number ONLY if free. Hold public APK SMS promotion until live delivery is verified. |
| **Transactional Email (Custom SMTP)** | PARTIAL (Auth ready; **secure single-use expiring org-bound invite link fallback LIVE via migration `037`/`038`!**) | DISABLED (built-in rate-limited Supabase mail only) | Configure Resend / Brevo / Postmark SMTP in Supabase Dashboard -> Auth -> SMTP Settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`). Until then, employers share single-use invite links directly. |
| **Push Notifications (FCM)** | NOT CONFIGURED (In-app DB notifications active) | No `google-services.json` in `FleetWala-Android/android/app/` | Optional: create Firebase Spark (free) project, add `google-services.json`, `firebase_core`, `firebase_messaging`, and server creds. |
| **File Storage (Supabase Storage)** | PASS (`worker-private-documents`, PDF/DOC/DOCX ≤5 MB, signed URLs) | Hosted bucket active; migration `036` applied | Verify `worker_docs_authorized_employer_read` policy in Supabase Dashboard SQL Editor if storage admin skipped it during push. |
| **Location & Maps** | PASS (Manual city + locality picker persisted locally & in DB; zero background GPS) | Zero paid API key needed | Optional later if live km-distance routing is requested. |
| **Payments (Razorpay / Cashfree)** | **STRICTLY DISABLED (`PAYMENTS_ENABLED=false`)** | Enforced in API (`403`), UI, and DB trigger | None required at launch. Keep `PAYMENTS_ENABLED=false`. |
