import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMPANY_SETUP, employerDestination, isEmployerFlow } from './employer-setup.ts';

const employer = { isEmployer: true, isAdmin: false, isWorker: false, phoneVerified: false, onboarded: false, employerOrg: null };
const verified = { ...employer, phoneVerified: true };
const member = { ...verified, onboarded: true, employerOrg: { id: 'org', legal_name: 'Example', employer_type: 'company', verification_state: 'pending' } };
const fresh = { ...employer, isEmployer: false, isWorker: true };
const google = { app_metadata: { provider: 'google' } };

test('email confirmation cannot open employer shell before OTP', () => {
  assert.ok(isEmployerFlow(employer));
  for (const url of ['/employer', '/employer/jobs', COMPANY_SETUP, null]) {
    assert.equal(employerDestination(employer, url), '/verify-mobile?next=%2Fonboarding%2Femployer');
  }
});
test('after OTP a stale dashboard link must lead to company setup', () => {
  assert.equal(employerDestination(verified, '/employer'), COMPANY_SETUP);
  assert.equal(employerDestination(verified, '/employer/company'), COMPANY_SETUP);
});
test('existing membership resumes the requested page after verification', () => {
  assert.equal(employerDestination({ ...member, phoneVerified: false }, '/employer/jobs'), '/verify-mobile?next=%2Femployer%2Fjobs');
  assert.equal(employerDestination(member, '/employer/jobs'), '/employer/jobs');
  assert.equal(employerDestination(member, COMPANY_SETUP), '/employer');
});
test('reject external destinations, loops and admin destinations', () => {
  for (const url of ['//example.test', 'https://example.test', '/verify-mobile', '/operations/console', '/employer/../admin', '/employer/%2e%2e/admin']) {
    assert.equal(employerDestination(member, url), '/employer');
  }
});
test('team invites continue without creating a new company', () => {
  assert.equal(employerDestination(verified, '/invite/abcd-1234'), '/invite/abcd-1234');
  assert.equal(employerDestination(employer, '/invite/abcd-1234'), '/verify-mobile?next=%2Finvite%2Fabcd-1234');
});
test('Google without role can start setup on the employer web flow', () => {
  assert.ok(isEmployerFlow(fresh, google));
  assert.equal(isEmployerFlow({ ...fresh, isWorker: false }, google), false);
});
test('do not reroute admin or established workers', () => {
  assert.equal(isEmployerFlow({ ...employer, isAdmin: true }, google), false);
  assert.equal(isEmployerFlow({ ...fresh, onboarded: true }, google), false);
  assert.equal(isEmployerFlow(fresh, { ...google, user_metadata: { role: 'worker' } }), false);
  assert.equal(isEmployerFlow(fresh), false);
});

test('direct /employer, /employer/company, and /verify-mobile?next=%2Femployer stay consistent', () => {
  assert.equal(employerDestination(employer, '/employer/company'), '/verify-mobile?next=%2Fonboarding%2Femployer');
  assert.equal(employerDestination(verified, '/verify-mobile?next=%2Femployer'), COMPANY_SETUP);
  assert.equal(employerDestination(member, '/employer/company'), '/employer/company');
});

test('fetchAuthCapabilities classifies 429, 5xx, HTML warmup, timeout, and valid JSON cleanly', async () => {
  const { fetchAuthCapabilities } = await import('./supabase.ts');
  const origFetch = globalThis.fetch;
  try {
    globalThis.fetch = (async () =>
      new Response(JSON.stringify({ phoneAuthEnabled: true, mode: 'connectotp_live', otpLength: 6, resendCooldownSeconds: 30, paymentsEnabled: false }), {
        status: 200,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      })) as typeof fetch;
    const ok = await fetchAuthCapabilities();
    assert.equal(ok.phoneAuthEnabled, true);
    assert.equal(ok.checkFailed, undefined);
    assert.equal(ok.paymentsEnabled, false);

    globalThis.fetch = (async () => new Response('Too Many Requests', { status: 429 })) as typeof fetch;
    const rl = await fetchAuthCapabilities();
    assert.equal(rl.phoneAuthEnabled, false);
    assert.equal(rl.checkFailed, true);
    assert.equal(rl.failureReason, 'rate_limited');
    assert.equal(rl.httpStatus, 429);

    globalThis.fetch = (async () => new Response('<html>warming up</html>', { status: 200, headers: { 'content-type': 'text/html' } })) as typeof fetch;
    const html = await fetchAuthCapabilities();
    assert.equal(html.checkFailed, true);
    assert.equal(html.failureReason, 'warmup_html');

    globalThis.fetch = (async () => new Response('bad gateway', { status: 502 })) as typeof fetch;
    const srv = await fetchAuthCapabilities();
    assert.equal(srv.checkFailed, true);
    assert.equal(srv.failureReason, 'service_error');

    globalThis.fetch = (async () => {
      const err = new Error('aborted');
      err.name = 'AbortError';
      throw err;
    }) as typeof fetch;
    const to = await fetchAuthCapabilities();
    assert.equal(to.checkFailed, true);
    assert.equal(to.failureReason, 'timeout');
  } finally {
    globalThis.fetch = origFetch;
  }
});
