# FleetWala dashboard walkthrough

From `artifacts/fleetwala`, run `npm run demo:dashboards` with the workspace dependencies installed. Open [Employer](http://127.0.0.1:5196/employer) or [Admin](http://127.0.0.1:5196/admin). The link at the bottom switches workspaces.

This local Vite server uses sample records stored in the browser. It renders the dashboard components with a local data adapter. It has no live login or access to the real database. The walkthrough is separate from the production entry point. Do not enter real candidate information here.

## Try the hiring flow

1. In Employer, open Jobs, post a job and submit for review.
2. In Admin, open Job reviews, check the job and approve it or send it back with a reason.
3. Return to Employer and refresh Jobs. Check the updated status.
4. Open Applicants, select a sample profile, change its stage and schedule an interview. Use Interviews to record an outcome.
5. In Overview, change the date range and choose Hiring report for a CSV of applications submitted in that period.

The deployed app uses Supabase permissions, mobile verification and website reviewer access. The walkthrough does not activate payments, SMS or email delivery.
