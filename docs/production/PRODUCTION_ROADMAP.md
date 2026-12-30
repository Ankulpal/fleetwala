# FleetWala — Production Roadmap (FW-P01 → FW-P14)

**Founder:** Ankul Pal  
**Date:** 2026-12-30  
**Target Market:** India (Logistics & Delivery Hiring Marketplace)

| Phase | Title | Status | Notes |
|---|---|---|---|
| FW-P01 | Repository & architecture audit | PASS | Inspected monorepo (`artifacts/api-server`, `artifacts/fleetwala`), `FleetWala-Android`, migrations `001`–`035`, `android-tools`, `.env` keys (values redacted). |
| FW-P02 | Existing implementation & gap analysis | PASS | Identified payment guard gap, employer OAuth mobile guard gap, Android v1.0.2 missing persistence/filters/interviews/resume-replace/safety sheets, web `localStorage` notes/saved candidates. |
| FW-P03 | Database & backend completion | PASS | Added `feature-flags.ts`, Express 5 `billing.ts` (`PAYMENTS_ENABLED=false`, HTTP `403 PAYMENTS_DISABLED`), `billing.test.ts`, migration `036_production_hardening_payments_off_and_workflows.sql`, and SQL test `036_production_hardening.sql`. |
| FW-P04 | Authentication & role management | PASS | Enforced mandatory mobile verification on ALL employer routes (`ProtectedEmployerRoute`, `login`, `signup`, `callback`). Zero public admin registration. |
| FW-P05 | Android job seeker application (v1.0.3+4) | PARTIAL | Code complete, `flutter analyze` 0 errors, `widget_test.dart` 7/7 PASS (320–430px), `preview_test.dart` running after modal fixes; **Physical USB device testing NOT TESTED (no device attached)**. |
| FW-P06 | Employer dashboard completion | PASS | White sidebar enforced, Free Launch Access billing, DB-backed recruiter notes & saved candidates, Candidate Profile & Authorized Resume drawer, Interview Reschedule, Company Profile editor, Team Invites. |
| FW-P07 | Admin dashboard completion | PASS | Platform snapshot & city analytics, Job Restore, Employer Reject/Restore, Report category filters, Support Ticket Reply dialog, Seeker status filter, Admin Settings live flags. |
| FW-P08 | Cross-platform workflow integration | PARTIAL | Full 20-step workflow coded & unit-tested; migration `035`–`036` await founder approval to apply on hosted Supabase `jigbzsaaowtyaqhreplg`. |
| FW-P09 | Messaging, notifications & external providers | PARTIAL | Google OAuth & ConnectOTP live hook coded/verified previously; Custom SMTP, FCM push, and Google Maps key pending founder credentials. |
| FW-P10 | Figma matching & UI/UX refinement | PARTIAL | Verified white sidebar, golden yellow active pill, navy typography against approved local HTML references at `768/1280/1440px`. Figma MCP unavailable (gap documented). |
| FW-P11 | Security, privacy & performance review | PASS | Server-side `PAYMENTS_ENABLED=false`, DB payment trigger, private document RLS, no `service_role` in clients, OTP redaction, no mock auth in production. |
| FW-P12 | End-to-end testing & bug fixing | PARTIAL | Automated API (11/12, 1 skipped Docker), Web (133/133), Flutter widget (7/7), Browser walkthrough (`/employer`, `/admin`) PASS. Live DB E2E & physical Android device test pending. |
| FW-P13 | Production build & release preparation | PARTIAL | API `dist/index.mjs` & Web `dist/public` built (local `.env.local` flag noted); signed Android `1.0.3+4` APK/AAB building next. |
| FW-P14 | Final verification & CTO report | PASS | All 14 production docs created & Hindi report delivered. |
| FW-P15 | Isolated local DB/E2E validation, FW-BUG-009 fix, live Figma MCP, domain audit | PASS (local) / HOLD (public) | Docker & `local-supabase` started; Backend **12/12 PASS** (Test #4 unskipped); `035`/`036` applied + idempotent + 2 SQL/Storage bugs fixed (`FW-BUG-012`/`013`); `FW-BUG-009` fixed (0 localhost leaks); 14-step E2E + restart persistence **PASS**; Figma MCP verified live; `fleetwala.app`/`api.fleetwala.app` verified; `adb devices` empty. |
