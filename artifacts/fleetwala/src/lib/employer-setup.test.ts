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
