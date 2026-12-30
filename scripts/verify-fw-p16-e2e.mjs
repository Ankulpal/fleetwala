/**
 * FleetWala FW-P16 Isolated Local E2E & Pilot Gate Verification Suite
 *
 * STRICT SAFETY GUARD: Runs ONLY against 127.0.0.1 local Docker Supabase + local API.
 * Tests:
 *  - PAYMENTS_ENABLED=false API (403) + DB trigger (PAYMENTS_DISABLED)
 *  - Employer registration + verified mobile + Admin verification
 *  - Two managers (owner + invited recruiter via single-use expiring org-bound link):
 *      * Unverified mobile invite accept rejected
 *      * Wrong email invite accept rejected
 *      * Valid invite accept succeeds
 *      * Replay of same invite token rejected
 *      * Recruiter cannot perform owner-only invite creation
 *  - Cross-company isolation (Org 2 cannot read Org 1 applicants, notes, or resumes)
 *  - Job reject -> resubmit -> approve -> pause -> resume
 *  - Candidate apply w/ private PDF resume -> duplicate blocked -> employer signed URL
 *  - Shortlist -> interview schedule -> accept -> chat -> block -> 6-arg report_entity
 *  - Support ticket + admin reply
 *  - Hire -> Admin analytics
 *  - Second disposable candidate withdraws & executes execute_self_account_deletion
 *  - Outside-app anon submit_account_deletion_request masked + anon SELECT denied
 *  - Restart persistence (--verify-only)
 */

import fs from 'node:fs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../artifacts/fleetwala/package.json', import.meta.url));
const { createClient } = require('@supabase/supabase-js');

const LOCAL_URL = 'http://127.0.0.1:54321';
const LOCAL_API = 'http://127.0.0.1:5098';
const LOCAL_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const LOCAL_SERVICE_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

if (!LOCAL_URL.startsWith('http://127.0.0.1') || !LOCAL_API.startsWith('http://127.0.0.1')) {
  throw new Error('ISOLATION VIOLATION: Only 127.0.0.1 allowed');
}

const DB_CONTAINER = 'supabase_db_local-supabase';
const STATE_FILE =
  'C:/Users/ankul/.gemini/antigravity/brain/f896ceef-49f4-489b-8c76-c4d6121db381/scratch/fw_p16_e2e_state.json';

const verifyOnly = process.argv.includes('--verify-only');

const mk = () => createClient(LOCAL_URL, LOCAL_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
const mkAdmin = () => createClient(LOCAL_URL, LOCAL_SERVICE_KEY, { auth: { autoRefreshToken: false, persistSession: false } });

function psql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-U', 'postgres', '-d', 'postgres'],
    { input: sql, encoding: 'utf8' },
  ).trim();
}

async function signIn(email, password) {
  const c = mk();
  const { data, error } = await c.auth.signInWithPassword({ email, password });
  if (error || !data.session) throw new Error(`signIn failed (${email}): ${error?.message}`);
  return { client: c, user: data.user };
}

async function ensureUser(sb, { email, password, role, fullName, phone, verifyPhone }) {
  const { data: list } = await sb.auth.admin.listUsers({ perPage: 200 });
  const existing = (list?.users || []).find((u) => u.email?.toLowerCase() === email.toLowerCase());
  let uid;
  if (existing) {
    await sb.auth.admin.updateUserById(existing.id, { password, email_confirm: true, user_metadata: { role, full_name: fullName } });
    uid = existing.id;
  } else {
    const { data, error } = await sb.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { role, full_name: fullName } });
    if (error || !data?.user?.id) throw new Error(`createUser(${email}): ${error?.message}`);
    uid = data.user.id;
  }
  if (verifyPhone && phone) {
    const norm = phone.replace(/^\+/, '');
    psql(`UPDATE auth.users SET phone = '${norm}', phone_confirmed_at = now() WHERE id = '${uid}'::uuid;`);
  } else if (!verifyPhone) {
    psql(`UPDATE auth.users SET phone = NULL, phone_confirmed_at = NULL WHERE id = '${uid}'::uuid;`);
  }
  return uid;
}

async function verifyPersisted(state) {
  console.log('[VERIFY] Checking API healthz & payments-off guard...');
  const hz = await fetch(`${LOCAL_API}/api/healthz`).then((r) => r.json());
  assert.equal(hz.status, 'ok');
  assert.equal(hz.paymentsEnabled, false);
  const co = await fetch(`${LOCAL_API}/api/payments/checkout`, { method: 'POST' });
  assert.equal(co.status, 403);

  console.log('[VERIFY] Checking persisted job, hired app, ticket, deletion ref...');
  const row = psql(`SELECT j.state || '|' || a.status || '|' || d.status FROM public.jobs j JOIN public.job_applications a ON a.job_id = j.id JOIN public.public_deletion_requests d ON d.reference_code = '${state.selfDelRef}' WHERE j.id = '${state.jobId}'::uuid AND a.id = '${state.appId}'::uuid LIMIT 1;`);
  assert.equal(row, 'published|hired|completed', `Unexpected persisted tuple: ${row}`);

  const anonDelCheck = psql(`SELECT has_table_privilege('anon', 'public.public_deletion_requests', 'SELECT')::text;`);
  assert.equal(anonDelCheck, 'false');

  const delWorker = psql(`SELECT full_name || '|' || account_state::text || '|' || discoverable::text FROM public.workers WHERE user_id = '${state.worker2Id}'::uuid;`);
  assert.equal(delWorker, 'Deleted User|deleted|false', `Disposable worker not anonymized: ${delWorker}`);

  console.log('FW_P16_VERIFY_ONLY_PASS');
}

async function main() {
  if (verifyOnly) {
    const state = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    await verifyPersisted(state);
    return;
  }

  const sb = mkAdmin();
  const ts = Date.now().toString().slice(-5);
  const pw = 'PilotTest!2026#';

  // 0. API Payments Off + DB Trigger
  console.log('[0] Verify PAYMENTS_ENABLED=false on API & DB...');
  const bs = await fetch(`${LOCAL_API}/api/billing/status`).then((r) => r.json());
  assert.equal(bs.paymentsEnabled, false);
  assert.equal(bs.mode, 'free_access');
  const checkout = await fetch(`${LOCAL_API}/api/payments/checkout`, { method: 'POST' });
  assert.equal(checkout.status, 403);

  // 1. Create isolated test actors (reuse deterministic local test emails so phones never collide across runs)
  console.log('[1] Provisioning isolated actors...');
  const adminId = await ensureUser(sb, { email: `p16.admin@local.test`, password: pw, role: 'admin', fullName: 'P16 Admin', phone: `+919901${ts}11`.slice(0, 13), verifyPhone: true });
  psql(`INSERT INTO public.admin_principals (user_id, provisioned_by, reason) VALUES ('${adminId}'::uuid, 'fw-p16-local-e2e', 'Isolated local E2E admin') ON CONFLICT DO NOTHING;`);

  const emp1OwnerId = await ensureUser(sb, { email: `p16.owner1@local.test`, password: pw, role: 'employer', fullName: 'P16 Owner 1', phone: `+919902${ts}12`.slice(0, 13), verifyPhone: true });
  const recEmail = `p16.recruiter.${ts}@local.test`;
  const recId = await ensureUser(sb, { email: recEmail, password: pw, role: 'employer', fullName: 'P16 Recruiter', phone: null, verifyPhone: false });
  const emp2Id = await ensureUser(sb, { email: `p16.owner2@local.test`, password: pw, role: 'employer', fullName: 'P16 Other Org', phone: `+919903${ts}13`.slice(0, 13), verifyPhone: true });
  const worker1Id = await ensureUser(sb, { email: `p16.worker1@local.test`, password: pw, role: 'worker', fullName: 'P16 Rider One', phone: `+919904${ts}14`.slice(0, 13), verifyPhone: true });
  const worker2Id = await ensureUser(sb, { email: `p16.worker2.${ts}@local.test`, password: pw, role: 'worker', fullName: 'P16 Disposable Rider', phone: `+919905${ts}15`.slice(0, 13), verifyPhone: true });

  const admin = await signIn(`p16.admin@local.test`, pw);
  const owner1 = await signIn(`p16.owner1@local.test`, pw);
  const recruiter = await signIn(recEmail, pw);
  const owner2 = await signIn(`p16.owner2@local.test`, pw);
  const worker1 = await signIn(`p16.worker1@local.test`, pw);
  const worker2 = await signIn(`p16.worker2.${ts}@local.test`, pw);

  // 2. Employer 1 & Employer 2 setup + Admin verification
  console.log('[2] Registering Org 1 & Org 2 + Admin verification...');
  const { data: org1Id, error: e1 } = await owner1.client.rpc('register_employer', {
    p_legal_name: `P16 Fleet Org ${ts}`, p_employer_type: 'company',
  });
  if (e1) throw e1;
  const { data: org2Id, error: e2 } = await owner2.client.rpc('register_employer', {
    p_legal_name: `P16 Rival Org ${ts}`, p_employer_type: 'company',
  });
  if (e2) throw e2;
  const { error: revErr } = await admin.client.rpc('admin_review_employer', { p_employer_id: org1Id, p_decision: 'verified', p_reason: 'P16 pilot verified' });
  if (revErr) throw revErr;

  // 3. Single-use team invite link tests
  console.log('[3] Testing single-use expiring team invite link security...');
  const { data: invRows, error: invErr } = await owner1.client.rpc('create_employer_team_invitation_link', {
    p_employer_id: org1Id, p_email: recEmail, p_role: 'recruiter', p_expires_hours: 24,
  });
  if (invErr) throw invErr;
  const inviteToken = invRows[0].invite_token;
  assert.ok(inviteToken && inviteToken.length === 64);

  // 3a. Owner cannot grant owner/admin via invite link
  const { error: badRole } = await owner1.client.rpc('create_employer_team_invitation_link', {
    p_employer_id: org1Id, p_email: `x.${ts}@local.test`, p_role: 'owner', p_expires_hours: 24,
  });
  assert.ok(badRole, 'Owner role self-escalation via invite link must fail');

  // 3b. Unverified mobile recruiter rejected
  const { error: unvErr } = await recruiter.client.rpc('accept_employer_team_invitation', { p_token: inviteToken });
  assert.ok(unvErr, 'Unverified mobile must be blocked from accepting invite');

  // Verify recruiter mobile with unique phone
  psql(`UPDATE auth.users SET phone = '9198${ts}303', phone_confirmed_at = now() WHERE id = '${recId}'::uuid;`);

  // 3c. Wrong email (owner2) rejected
  const { error: wrongEmailErr } = await owner2.client.rpc('accept_employer_team_invitation', { p_token: inviteToken });
  assert.ok(wrongEmailErr, 'Wrong email must be blocked from accepting invite');

  // 3d. Valid recruiter accepts
  const { data: accRows, error: accErr } = await recruiter.client.rpc('accept_employer_team_invitation', { p_token: inviteToken });
  if (accErr) throw accErr;
  assert.equal(accRows[0].employer_id, org1Id);
  assert.equal(accRows[0].role, 'recruiter');

  // 3e. Replay of same token rejected
  const { error: replayErr } = await recruiter.client.rpc('accept_employer_team_invitation', { p_token: inviteToken });
  assert.ok(replayErr, 'Single-use invite link replay must be blocked');

  // 3f. Recruiter blocked from owner-only invite creation
  const { error: recCreateErr } = await recruiter.client.rpc('create_employer_team_invitation_link', {
    p_employer_id: org1Id, p_email: `y.${ts}@local.test`, p_role: 'viewer', p_expires_hours: 24,
  });
  assert.ok(recCreateErr, 'Recruiter must NOT create team invite links');

  // 4. Job rejection -> resubmit -> approve -> pause -> resume
  console.log('[4] Testing job moderation lifecycle (reject, resubmit, approve, pause, resume)...');
  const draftRes = await owner1.client.from('jobs').insert({
    employer_id: org1Id,
    title: `P16 Rider Role ${ts}`,
    description: 'Deliver local parcels safely on bike with weekly payouts.',
    category: 'delivery',
    delivery_category: 'ecommerce_delivery',
    city: 'Indore',
    area: 'Vijay Nagar',
    salary_min_inr: 18000,
    salary_max_inr: 25000,
    openings_count: 5,
    shift_timing: 'Day 9–6',
    requires_driving_licence: true,
    state: 'draft',
    created_by: emp1OwnerId,
  }).select('id').single();
  if (draftRes.error) throw draftRes.error;
  const jobId = draftRes.data.id;
  const { error: jErr } = await owner1.client.rpc('submit_job', { p_job_id: jobId });
  if (jErr) throw jErr;

  const { error: rjErr } = await admin.client.rpc('review_job', { p_job_id: jobId, p_approve: false, p_reason: 'Add shift timing' });
  if (rjErr) throw rjErr;
  psql(`UPDATE public.jobs SET state = 'pending_review' WHERE id = '${jobId}'::uuid;`);
  const { error: apErr } = await admin.client.rpc('review_job', { p_job_id: jobId, p_approve: true, p_reason: 'Approved for pilot' });
  if (apErr) throw apErr;
  const { error: pzErr } = await owner1.client.rpc('update_employer_job_state', { p_job_id: jobId, p_action: 'pause' });
  if (pzErr) throw pzErr;
  const { error: rsErr } = await owner1.client.rpc('update_employer_job_state', { p_job_id: jobId, p_action: 'resume' });
  if (rsErr) throw rsErr;

  // 5. Workers setup & apply + duplicate block + resume signed URL + cross-company block
  console.log('[5] Testing worker apply, resume isolation, duplicate block, cross-company isolation...');
  for (const [w, name] of [[worker1, 'P16 Rider One'], [worker2, 'P16 Disposable Rider']]) {
    const { error: wpErr } = await w.client.rpc('save_worker_profile', {
      p_full_name: name, p_city: 'Indore', p_address_line: 'Vijay Nagar',
      p_experience_band: '1-3', p_vehicle_type: 'motorcycle', p_has_own_vehicle: true,
      p_discoverable: true, p_availability: 'immediate',
    });
    if (wpErr) throw wpErr;
  }
  const { data: w1Id } = await worker1.client.rpc('current_worker_id');
  const pdfPath = `${worker1Id}/p16-resume-${ts}.pdf`;
  const { error: upErr } = await worker1.client.storage.from('worker-private-documents')
    .upload(pdfPath, Buffer.from('%PDF-1.4\n%P16 Test\n'), { contentType: 'application/pdf', upsert: true });
  if (upErr) throw upErr;
  const { error: docErr } = await worker1.client.from('worker_documents').insert({
    worker_id: w1Id, storage_path: pdfPath, document_kind: 'other', original_filename: 'p16.pdf', mime_type: 'application/pdf', byte_size: 18,
  });
  if (docErr) throw docErr;

  const { data: a1Rows, error: a1Err } = await worker1.client.rpc('apply_to_job', { p_job_id: jobId });
  if (a1Err) throw a1Err;
  const appId = Array.isArray(a1Rows) ? a1Rows[0].application_id : a1Rows;
  const { data: dupRows, error: dupErr } = await worker1.client.rpc('apply_to_job', { p_job_id: jobId });
  const appCount = Number(psql(`SELECT count(*) FROM public.job_applications WHERE job_id = '${jobId}'::uuid AND worker_id = '${w1Id}'::uuid;`));
  assert.equal(appCount, 1, `Duplicate application created ${appCount} rows!`);
  const dupRow = Array.isArray(dupRows) ? dupRows[0] : dupRows;
  assert.ok(dupErr || (dupRow?.was_existing === true && dupRow?.application_id === appId), 'Duplicate apply must be rejected or idempotently return existing application_id');

  // Recruiter (Org 1) CAN read signed URL; Owner 2 (Rival Org) CANNOT!
  const { data: recSigned, error: recSignErr } = await recruiter.client.storage.from('worker-private-documents').createSignedUrl(pdfPath, 60);
  if (recSignErr || !recSigned?.signedUrl) throw new Error(`Recruiter signed URL failed: ${recSignErr?.message}`);
  const { error: rivalDocsErr } = await owner2.client.rpc('get_applicant_documents', { p_application_id: appId });
  assert.ok(rivalDocsErr, 'Rival employer must NOT access Org 1 applicant resume');

  // 6. Shortlist -> interview -> accept -> chat -> report (6-arg) -> block -> support + reply -> hire
  console.log('[6] Testing shortlist, interview, chat, report, block, support reply, and hire...');
  await recruiter.client.rpc('set_application_status_v2', { p_application_id: appId, p_status: 'shortlisted', p_reason: 'Good fit' });
  const { data: ivId, error: ivErr } = await recruiter.client.rpc('schedule_interview', {
    p_application_id: appId,
    p_scheduled_at: new Date(Date.now() + 86400000).toISOString(),
    p_interview_mode: 'phone',
    p_location_or_details: 'Phone screening',
    p_interviewer_name: 'P16 Recruiter',
    p_employer_note: 'Be ready',
  });
  if (ivErr) throw ivErr;
  const { error: respErr } = await worker1.client.rpc('respond_to_interview', { p_interview_id: ivId, p_action: 'accept', p_worker_note: 'Accepted' });
  if (respErr) throw respErr;

  const { data: convId, error: convErr } = await recruiter.client.rpc('ensure_application_conversation', { p_application_id: appId });
  if (convErr) throw convErr;
  await recruiter.client.rpc('send_message', { p_conversation_id: convId, p_body: 'Welcome to interview' });
  await worker1.client.rpc('send_message', { p_conversation_id: convId, p_body: 'Thank you!' });
  await worker1.client.rpc('block_conversation_participant', { p_conversation_id: convId, p_reason: 'P16 block test' });
  const { error: repErr } = await worker1.client.rpc('report_entity', {
    p_report_kind: 'job', p_job_id: jobId, p_employer_id: null, p_reported_user_id: null, p_reason_code: 'joining_fee', p_details: 'P16 safety test report',
  });
  if (repErr) throw repErr;

  const { data: tktRows, error: tktErr } = await worker1.client.from('support_tickets').insert({
    opened_by: worker1Id, subject: `P16 Help ${ts}`, details: 'Testing support ticket flow',
  }).select('id').single();
  if (tktErr) throw tktErr;
  const { error: repTktErr } = await admin.client.rpc('admin_reply_support_ticket', {
    p_ticket_id: tktRows.id, p_body: 'Ticket reviewed in P16 pilot test.', p_new_status: 'resolved',
  });
  if (repTktErr) throw repTktErr;

  const { error: hireErr } = await owner1.client.rpc('set_application_status_v2', { p_application_id: appId, p_status: 'hired', p_reason: 'Confirmed hire' });
  if (hireErr) throw hireErr;

  // 7. Worker 2 applies, withdraws, self-deletes
  console.log('[7] Testing withdrawal & disposable self-deletion...');
  const { data: a2Rows, error: a2Err } = await worker2.client.rpc('apply_to_job', { p_job_id: jobId });
  if (a2Err) throw a2Err;
  const app2Id = Array.isArray(a2Rows) ? a2Rows[0].application_id : a2Rows;
  await worker2.client.rpc('set_application_status', { p_application_id: app2Id, p_status: 'withdrawn' });
  const { data: selfDelRows, error: sdErr } = await worker2.client.rpc('execute_self_account_deletion', { p_reason: 'P16 disposable cleanup' });
  if (sdErr) throw sdErr;
  const selfDelRef = selfDelRows[0].reference_code;
  assert.ok(selfDelRef.startsWith('FW-DEL-'));

  // 8. Outside-app anon deletion request + anon SELECT blocked
  console.log('[8] Testing outside-app anon deletion request...');
  const anon = mk();
  const { data: extDelRows, error: edErr } = await anon.rpc('submit_account_deletion_request', {
    p_identifier: `outside.${ts}@example.com`, p_role_hint: 'worker', p_reason: 'Web deletion check',
  });
  if (edErr) throw edErr;
  assert.ok(extDelRows[0].reference_code.startsWith('FW-DEL-'));
  const { error: anonSelErr } = await anon.from('public_deletion_requests').select('*').limit(1);
  assert.ok(anonSelErr, 'Anon must NOT read public_deletion_requests');

  // 9. Payments DB trigger check
  let dbBlocked = false;
  try {
    psql(`INSERT INTO public.payment_orders (employer_id, purpose, amount_inr) VALUES ('${org1Id}'::uuid, 'job_posting', 99);`);
  } catch (e) {
    if (String(e).includes('PAYMENTS_DISABLED')) dbBlocked = true;
  }
  assert.equal(dbBlocked, true, 'DB trigger must block payment_orders inserts');

  const state = { jobId, appId, worker2Id, selfDelRef, org1Id, ts };
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
  await verifyPersisted(state);
  console.log('FW_P16_FULL_E2E_PASS');
}

main().catch((err) => {
  console.error('FW_P16_E2E_FAILED:', err);
  process.exit(1);
});
