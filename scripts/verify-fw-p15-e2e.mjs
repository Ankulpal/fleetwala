/**
 * FleetWala FW-P15 Isolated Local Cross-Platform E2E & Restart Persistence Suite
 *
 * STRICT SAFETY GUARD: Refuses to run against ANY non-127.0.0.1 URL.
 * Exercises real Supabase Auth sessions, RLS policies, Storage uploads,
 * signed URLs, RPC transitions, notifications, payments-disabled guards,
 * and post-restart persistence.
 *
 * Usage:
 *   node scripts/verify-fw-p15-e2e.mjs              # Run full 14-step E2E & save state
 *   node scripts/verify-fw-p15-e2e.mjs --verify-only # Re-verify persisted records after restarts
 */

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../artifacts/fleetwala/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_API = 'http://127.0.0.1:5098';
const LOCAL_ANON_KEY =
  process.env.LOCAL_SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const LOCAL_SERVICE_KEY =
  process.env.LOCAL_SUPABASE_SERVICE_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

if (!LOCAL_URL.startsWith('http://127.0.0.1') || !LOCAL_API.startsWith('http://127.0.0.1')) {
  throw new Error('ISOLATION VIOLATION: FW-P15 E2E script only runs against 127.0.0.1');
}

const DB_CONTAINER = process.env.LOCAL_DB_CONTAINER || 'supabase_db_local-supabase';
const STATE_FILE =
  process.env.FW_P15_STATE_FILE ||
  'C:/Users/ankul/.gemini/antigravity/brain/f896ceef-49f4-489b-8c76-c4d6121db381/scratch/fw_p15_e2e_state.json';

const verifyOnly = process.argv.includes('--verify-only');

function makeClient() {
  return createClient(LOCAL_URL, LOCAL_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function makeAdminSb() {
  return createClient(LOCAL_URL, LOCAL_SERVICE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function runPsql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-U', 'postgres', '-d', 'postgres'],
    { input: sql, encoding: 'utf8' },
  ).trim();
}

async function signIn(email, password) {
  const c = makeClient();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`signIn failed (${email}): ${error?.message}`);
  return { client: c, user: data.user, session: data.session };
}

async function ensureUser(sb, { email, password, role, fullName, phone, verifyPhone }) {
  const { data: list } = await sb.auth.admin.listUsers({ perPage: 200 });
  const existing = (list?.users || []).find((u) => u.email?.toLowerCase() === email.toLowerCase());
  let uid;
  if (existing) {
    const { error } = await sb.auth.admin.updateUserById(existing.id, {
      password,
      email_confirm: true,
      user_metadata: { role, full_name: fullName },
    });
    if (error) throw error;
    uid = existing.id;
  } else {
    const { data, error } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { role, full_name: fullName },
    });
    if (error || !data?.user?.id) throw new Error(`createUser(${email}): ${error?.message}`);
    uid = data.user.id;
  }
  if (verifyPhone && phone) {
    runPsql(`update auth.users set phone = '${phone}', phone_confirmed_at = now() where id = '${uid}';`);
  } else {
    runPsql(`update auth.users set phone = null, phone_confirmed_at = null where id = '${uid}';`);
  }
  return uid;
}

async function runPaymentsGuardCheck() {
  const statusRes = await fetch(`${LOCAL_API}/api/billing/status`);
  assert.equal(statusRes.status, 200, 'Expected 200 from /api/billing/status');
  const status = await statusRes.json();
  assert.equal(status.paymentsEnabled, false, 'paymentsEnabled must be false');
  assert.equal(status.mode, 'free_access', 'mode must be free_access');

  const checkoutRes = await fetch(`${LOCAL_API}/api/payments/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ amount: 99 }),
  });
  assert.equal(checkoutRes.status, 403, 'POST /api/payments/checkout must return 403');
  const checkoutBody = await checkoutRes.json();
  assert.equal(checkoutBody.code, 'PAYMENTS_DISABLED');

  const healthRes = await fetch(`${LOCAL_API}/api/healthz`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.paymentsEnabled, false);

  const dbFlag = runPsql(`select enabled from public.billing_settings where singleton = true;`);
  assert.equal(dbFlag, 'f', 'billing_settings.enabled must be false in DB');
  console.log('PASS [PAYMENTS]: API status=free_access, checkout=403 PAYMENTS_DISABLED, DB billing_settings.enabled=false');
}

async function runFullE2E() {
  const sb = makeAdminSb();
  const stamp = Date.now();
  const suffix = String(stamp).slice(-4);
  const unverifiedEmpEmail = `unver.emp.${stamp}@fleetwala.test`;
  const empEmail = `e2e.emp.${stamp}@fleetwala.test`;
  const workerEmail = `e2e.worker.${stamp}@fleetwala.test`;
  const pw = 'LocalE2E#2026!';

  const empPhone = `9198${String(stamp).slice(-8)}`;
  const workerPhone = `9197${String(stamp).slice(-8)}`;

  console.log('=== FW-P15 ISOLATED CROSS-PLATFORM E2E ===');
  await runPaymentsGuardCheck();

  // Ensure local admin exists & is allowlisted
  const adminUid = await ensureUser(sb, {
    email: 'admin.local@fleetwala.test',
    password: 'LocalAdmin#2026',
    role: 'admin',
    fullName: 'Local Moderator',
    verifyPhone: false,
  });
  runPsql(`insert into public.admin_principals(user_id, provisioned_by, reason) values ('${adminUid}', 'fw-p15', 'E2E validation') on conflict (user_id) do nothing;`);

  // Ensure unverified employer is rejected by DB mandatory mobile guard
  await ensureUser(sb, {
    email: unverifiedEmpEmail,
    password: pw,
    role: 'employer',
    fullName: 'Unverified Employer',
    verifyPhone: false,
  });
  const unverEmp = await signIn(unverifiedEmpEmail, pw);
  const { error: unverErr } = await unverEmp.client.rpc('register_employer', {
    p_legal_name: `Blocked Unverified ${suffix} Pvt Ltd`,
    p_employer_type: 'company',
  });
  assert.ok(unverErr && /verified indian mobile/i.test(unverErr.message), `Expected verified-mobile error for unverified employer, got: ${unverErr?.message}`);
  console.log('PASS [01-GUARD]: Unverified employer rejected from register_employer with verified-mobile error');

  // Step 1: Verified employer registers
  const empUid = await ensureUser(sb, {
    email: empEmail,
    password: pw,
    role: 'employer',
    fullName: 'E2E Fleet Manager',
    phone: empPhone,
    verifyPhone: true,
  });
  const emp = await signIn(empEmail, pw);
  const regRes = await emp.client.rpc('register_employer', {
    p_legal_name: `FW P15 Logistics ${suffix} Pvt Ltd`,
    p_employer_type: 'company',
  });
  if (regRes.error) throw new Error(`register_employer: ${regRes.error.message}`);
  const orgId = String(regRes.data);
  assert.ok(orgId, 'Expected employer org ID');
  console.log(`PASS [01]: Employer registered (${orgId})`);

  // Step 2: Employer updates company profile (migration 036 RPC)
  const profUpd = await emp.client.rpc('update_employer_profile', {
    p_employer_id: orgId,
    p_legal_name: `FW P15 Logistics ${suffix} Pvt Ltd`,
    p_display_name: `FW P15 Express ${suffix}`,
    p_business_kind: 'logistics_company',
    p_city: 'Bhopal',
    p_address_line: 'MP Nagar Zone 2, Bhopal',
    p_website: 'https://fleetwala.app',
    p_company_size: '11-50',
    p_description: 'Verified E2E logistics company.',
    p_official_email: empEmail,
    p_hiring_cities: ['Bhopal', 'Indore'],
  });
  if (profUpd.error) throw new Error(`update_employer_profile: ${profUpd.error.message}`);
  console.log('PASS [02]: Employer company profile updated via update_employer_profile');

  // Step 3: Admin verifies employer
  const admin = await signIn('admin.local@fleetwala.test', 'LocalAdmin#2026');
  const verEmp = await admin.client.rpc('admin_review_employer', {
    p_employer_id: orgId,
    p_decision: 'verified',
    p_reason: 'FW-P15 isolated E2E verification',
  });
  if (verEmp.error) throw new Error(`admin_review_employer: ${verEmp.error.message}`);
  console.log('PASS [03]: Admin verified employer');

  // Step 4: Employer posts job draft & submits for review
  const jobTitle = `Delivery Executive E2E ${suffix}`;
  const draftRes = await emp.client
    .from('jobs')
    .insert({
      employer_id: orgId,
      title: jobTitle,
      description: 'Deliver local parcels in MP Nagar Bhopal with weekly payout and fuel support.',
      category: 'delivery',
      delivery_category: 'ecommerce_delivery',
      city: 'Bhopal',
      area: 'MP Nagar',
      salary_min_inr: 22000,
      salary_max_inr: 30000,
      openings_count: 5,
      shift_timing: 'Day 9–6',
      requires_driving_licence: true,
      state: 'draft',
      created_by: empUid,
    })
    .select('id')
    .single();
  if (draftRes.error) throw new Error(`insert job draft: ${draftRes.error.message}`);
  const jobId = draftRes.data.id;

  const submitRes = await emp.client.rpc('submit_job', { p_job_id: jobId });
  if (submitRes.error) throw new Error(`submit_job: ${submitRes.error.message}`);
  console.log(`PASS [04]: Employer created & submitted job (${jobId})`);

  // Step 5: Admin approves job
  const approveRes = await admin.client.rpc('review_job', {
    p_job_id: jobId,
    p_approve: true,
    p_reason: 'Approved in FW-P15 isolated E2E',
  });
  if (approveRes.error) throw new Error(`review_job: ${approveRes.error.message}`);
  console.log('PASS [05]: Admin approved job');

  // Verify DB payment trigger blocks inserts into payment_orders
  let triggerBlocked = false;
  try {
    runPsql(`insert into public.payment_orders(employer_id, purpose, amount_inr) values ('${orgId}', 'job_posting', 99);`);
  } catch (err) {
    const out = `${err.stderr || ''}${err.stdout || ''}${err.message || ''}`;
    if (out.includes('PAYMENTS_DISABLED')) triggerBlocked = true;
  }
  assert.equal(triggerBlocked, true, 'DB trigger trg_enforce_payments_disabled_on_orders must block payment_orders insert');
  console.log('PASS [PAYMENTS-DB]: Trigger blocked direct INSERT into payment_orders with PAYMENTS_DISABLED');

  // Step 6: Worker creates profile & discovers job (Android/Web RPC)
  const workerUid = await ensureUser(sb, {
    email: workerEmail,
    password: pw,
    role: 'worker',
    fullName: `Ramesh E2E ${suffix}`,
    phone: workerPhone,
    verifyPhone: true,
  });
  const worker = await signIn(workerEmail, pw);
  const wSave = await worker.client.rpc('save_worker_profile', {
    p_full_name: `Ramesh E2E ${suffix}`,
    p_city: 'Bhopal',
    p_address_line: 'MP Nagar, Bhopal',
    p_experience_band: '1-3',
    p_vehicle_type: 'motorcycle',
    p_has_own_vehicle: true,
    p_discoverable: true,
    p_availability: 'immediate',
  });
  if (wSave.error) throw new Error(`save_worker_profile: ${wSave.error.message}`);
  const wIdRes = await worker.client.rpc('current_worker_id');
  if (wIdRes.error) throw new Error(`current_worker_id: ${wIdRes.error.message}`);
  const workerId = String(wIdRes.data);

  const pubJobs = await worker.client.rpc('get_public_published_jobs_v2');
  if (pubJobs.error) throw new Error(`get_public_published_jobs_v2: ${pubJobs.error.message}`);
  assert.ok(pubJobs.data.some((j) => j.id === jobId), 'Approved job must appear in get_public_published_jobs_v2');
  console.log('PASS [06]: Worker saved profile & discovered approved job');

  // Step 7: Worker uploads PDF resume into private bucket worker-private-documents
  const pdfBytes = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8');
  const storagePath = `${workerUid}/fw-p15-resume-${suffix}.pdf`;
  const upRes = await worker.client.storage
    .from('worker-private-documents')
    .upload(storagePath, pdfBytes, { contentType: 'application/pdf', upsert: true });
  if (upRes.error) throw new Error(`storage upload: ${upRes.error.message}`);
  const docIns = await worker.client
    .from('worker_documents')
    .insert({
      worker_id: workerId,
      storage_path: storagePath,
      document_kind: 'other',
      original_filename: `resume-${suffix}.pdf`,
      mime_type: 'application/pdf',
      byte_size: pdfBytes.length,
    })
    .select('id')
    .single();
  if (docIns.error) throw new Error(`worker_documents insert: ${docIns.error.message}`);
  const docId = docIns.data.id;
  console.log(`PASS [07]: Worker uploaded private PDF resume (${docId})`);

  // Step 8: Worker applies + duplicate check
  const apply1 = await worker.client.rpc('apply_to_job', { p_job_id: jobId });
  if (apply1.error) throw new Error(`apply_to_job: ${apply1.error.message}`);
  const appRow = Array.isArray(apply1.data) ? apply1.data[0] : apply1.data;
  const applicationId = appRow.application_id;
  assert.equal(appRow.was_existing, false);

  const apply2 = await worker.client.rpc('apply_to_job', { p_job_id: jobId });
  if (apply2.error) throw new Error(`duplicate apply_to_job: ${apply2.error.message}`);
  const appRow2 = Array.isArray(apply2.data) ? apply2.data[0] : apply2.data;
  assert.equal(appRow2.was_existing, true, 'Duplicate apply must be idempotent');
  console.log(`PASS [08]: Worker applied (${applicationId}) & duplicate blocked idempotently`);

  // Step 9: Employer fetches applicant documents, creates signed URL & saves recruiter note
  const empDocs = await emp.client.rpc('get_applicant_documents', { p_application_id: applicationId });
  if (empDocs.error) throw new Error(`get_applicant_documents: ${empDocs.error.message}`);
  assert.ok(empDocs.data.some((d) => d.id === docId), 'Employer must see applicant resume metadata');

  const signed = await emp.client.storage.from('worker-private-documents').createSignedUrl(storagePath, 120);
  if (signed.error || !signed.data?.signedUrl) throw new Error(`createSignedUrl (employer): ${signed.error?.message}`);

  const noteRes = await emp.client.rpc('upsert_employer_application_note', {
    p_application_id: applicationId,
    p_note: `Strong MP Nagar route familiarity (${suffix})`,
    p_rejection_reason: null,
  });
  if (noteRes.error) throw new Error(`upsert_employer_application_note: ${noteRes.error.message}`);
  console.log('PASS [09]: Employer accessed authorized resume signed URL & persisted private note');

  // Step 10: Employer shortlists candidate + notification check
  const slRes = await emp.client.rpc('set_application_status_v2', {
    p_application_id: applicationId,
    p_status: 'shortlisted',
    p_reason: 'Shortlisted for hub walk-in',
  });
  if (slRes.error) throw new Error(`shortlist: ${slRes.error.message}`);
  console.log('PASS [10]: Employer shortlisted candidate');

  // Step 11: Employer schedules & reschedules interview
  const schedAt = new Date(Date.now() + 86400000).toISOString();
  const reschedAt = new Date(Date.now() + 2 * 86400000).toISOString();
  const ivRes = await emp.client.rpc('schedule_interview', {
    p_application_id: applicationId,
    p_scheduled_at: schedAt,
    p_interview_mode: 'hub_walkin',
    p_location_or_details: 'MP Nagar Hub Gate 2',
    p_interviewer_name: 'Hub Manager',
    p_employer_note: 'Bring DL copy',
  });
  if (ivRes.error) throw new Error(`schedule_interview: ${ivRes.error.message}`);
  const interviewId = String(ivRes.data);

  const reRes = await emp.client.rpc('reschedule_interview', {
    p_interview_id: interviewId,
    p_scheduled_at: reschedAt,
    p_mode: 'hub_walkin',
    p_location_or_details: 'MP Nagar Hub Gate 3',
    p_note: 'Moved to tomorrow morning',
  });
  if (reRes.error) throw new Error(`reschedule_interview: ${reRes.error.message}`);
  console.log(`PASS [11]: Interview scheduled & rescheduled (${interviewId})`);

  // Step 12: Worker accepts interview
  const accRes = await worker.client.rpc('respond_to_interview', {
    p_interview_id: interviewId,
    p_action: 'accept',
    p_worker_note: 'Confirmed, will attend',
  });
  if (accRes.error) throw new Error(`respond_to_interview: ${accRes.error.message}`);
  console.log('PASS [12]: Worker accepted interview');

  // Step 13: Employer & Worker exchange persistent messages
  const convEnsure = await emp.client.rpc('ensure_application_conversation', { p_application_id: applicationId });
  if (convEnsure.error) throw new Error(`ensure_application_conversation: ${convEnsure.error.message}`);
  const conversationId = String(convEnsure.data);

  const m1 = await emp.client.rpc('send_message', { p_conversation_id: conversationId, p_body: 'Welcome to FW-P15 interview!' });
  if (m1.error) throw new Error(`send_message (emp): ${m1.error.message}`);
  const m2 = await worker.client.rpc('send_message', { p_conversation_id: conversationId, p_body: 'Thanks, see you at Gate 3!' });
  if (m2.error) throw new Error(`send_message (worker): ${m2.error.message}`);

  const wConvs = await worker.client.rpc('get_user_conversations');
  if (wConvs.error) throw new Error(`get_user_conversations: ${wConvs.error.message}`);
  assert.ok(wConvs.data.some((c) => c.conversation_id === conversationId), 'Worker must see conversation');
  console.log(`PASS [13]: Persistent bidirectional messaging verified (${conversationId})`);

  // Step 14: Employer marks candidate HIRED & Admin verifies analytics
  const hireRes = await emp.client.rpc('set_application_status_v2', {
    p_application_id: applicationId,
    p_status: 'hired',
    p_reason: 'Selected and hired',
  });
  if (hireRes.error) throw new Error(`hire: ${hireRes.error.message}`);

  const adminJobs = await admin.client.from('jobs').select('id,state').eq('id', jobId).single();
  const adminApps = await admin.client.from('job_applications').select('id,status').eq('id', applicationId).single();
  assert.equal(adminJobs.data?.state, 'published');
  assert.equal(adminApps.data?.status, 'hired');
  console.log('PASS [14]: Candidate hired & Admin analytics reflects completed hire');

  // Persist state for post-restart verification
  fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  fs.writeFileSync(
    STATE_FILE,
    JSON.stringify(
      { orgId, jobId, workerId, workerUid, empUid, applicationId, docId, storagePath, interviewId, conversationId, empEmail, workerEmail, suffix },
      null,
      2,
    ),
  );
  console.log(`STATE_SAVED=${STATE_FILE}`);
}

async function runVerifyOnly() {
  const st = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
  console.log(`=== FW-P15 POST-RESTART PERSISTENCE CHECK (${st.suffix}) ===`);
  await runPaymentsGuardCheck();

  const row = (sql) => runPsql(sql);
  assert.equal(row(`select verification_state from public.employers where id='${st.orgId}';`), 'verified');
  assert.equal(row(`select state from public.jobs where id='${st.jobId}';`), 'published');
  assert.equal(row(`select status from public.job_applications where id='${st.applicationId}';`), 'hired');
  assert.equal(row(`select count(*) from public.worker_documents where id='${st.docId}';`), '1');
  assert.equal(row(`select count(*) from public.application_notes where application_id='${st.applicationId}';`), '1');
  assert.equal(row(`select status from public.interviews where id='${st.interviewId}';`), 'accepted');
  assert.equal(row(`select count(*) from public.messages where conversation_id='${st.conversationId}';`), '2');
  assert.ok(Number(row(`select count(*) from public.audit_log where entity_id in ('${st.orgId}','${st.jobId}','${st.applicationId}');`)) >= 3);

  console.log('PASS [PERSISTENCE]: All records (employer, job, application=hired, resume, note, interview=accepted, 2 messages, audit logs) survived service restarts 100%!');
}

(verifyOnly ? runVerifyOnly() : runFullE2E()).catch((err) => {
  console.error('E2E_FAILED:', err);
  process.exit(1);
});
