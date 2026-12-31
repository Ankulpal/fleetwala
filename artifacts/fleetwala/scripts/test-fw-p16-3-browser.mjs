/**
 * FW-P16.3 Isolated Headless Chrome CDP Browser Regression Test
 *
 * STRICTLY LOCAL:
 *  - Connects ONLY to http://127.0.0.1:54321 (local Docker Supabase)
 *  - Spawns temporary mock capabilities server on http://127.0.0.1:5198
 *  - Spawns temporary Vite dev server on http://127.0.0.1:5197
 *  - Never touches hosted Supabase, live SMS, or production URLs
 *  - Writes zero screenshots into Git and cleans up all disposable local rows
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const appDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(appDir, '../..');
const require = createRequire(path.join(appDir, 'package.json'));
const { createClient } = require('@supabase/supabase-js');

const LOCAL_SB = 'http://127.0.0.1:54321';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

function killTree(proc) {
  if (!proc?.pid) return;
  try {
    if (process.platform === 'win32') {
      execFileSync('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { stdio: 'ignore' });
    } else {
      proc.kill('SIGKILL');
    }
  } catch {
    // ignore if already exited
  }
}

let VITE_PORT = 0;
let VITE_URL = '';
let MOCK_PORT = 0;
let MOCK_URL = '';
let CDP_PORT = 0;

// Standard Supabase CLI local-only demo keys (never used in production)
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0';
const SERVICE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImV4cCI6MTk4MzgxMjk5Nn0.EGIM96RAZx35lJzdJsyH-qQwv8Hdp7fsn3W0YpN81IU';

if (!LOCAL_SB.startsWith('http://127.0.0.1:')) throw new Error('ISOLATION_VIOLATION');

const sbAdmin = createClient(LOCAL_SB, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const psql = (sql) =>
  execFileSync(
    'docker',
    ['exec', '-i', 'supabase_db_local-supabase', 'psql', '-v', 'ON_ERROR_STOP=1', '-t', '-A', '-U', 'postgres', '-d', 'postgres'],
    { input: sql, encoding: 'utf8' }
  ).trim();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForHttp(url, timeoutMs = 45000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (res.status >= 200 && res.status < 500) return res;
    } catch {
      // retry until ready
    }
    await sleep(400);
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function createCdpClient(wsUrl) {
  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();
  const runtimeErrors = [];
  const consoleErrors = [];

  const ready = new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  ws.onmessage = (evt) => {
    const msg = JSON.parse(evt.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
      return;
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      const desc = msg.params?.exceptionDetails?.exception?.description || msg.params?.exceptionDetails?.text || 'Unknown exception';
      runtimeErrors.push(desc);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
      const txt = (msg.params.args || []).map((a) => a.value ?? a.description ?? '').join(' ');
      consoleErrors.push(txt);
    }
  };

  async function send(method, params = {}) {
    await ready;
    const id = nextId++;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async function evaluate(expression) {
    const res = await send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true,
    });
    if (res?.exceptionDetails) {
      throw new Error(`Eval failed: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`);
    }
    return res?.result?.value;
  }

  return {
    send,
    evaluate,
    runtimeErrors,
    consoleErrors,
    clearErrors() {
      runtimeErrors.length = 0;
      consoleErrors.length = 0;
    },
    close() {
      try { ws.close(); } catch { /* ignore */ }
    },
  };
}

async function waitFor(cdp, jsPredicate, desc, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  let lastVal;
  while (Date.now() < deadline) {
    try {
      lastVal = await cdp.evaluate(jsPredicate);
      if (lastVal) return lastVal;
    } catch {
      // navigation may be in flight
    }
    await sleep(250);
  }
  const snap = await cdp.evaluate('({ href: location.href, text: (document.body?.innerText || "").slice(0, 600), mainHtml: (document.querySelector("main")?.innerHTML || "").slice(0, 400) })').catch(() => ({}));
  throw new Error(`Timed out waiting for: ${desc}. Last=${JSON.stringify(lastVal)} Snap=${JSON.stringify(snap)} RuntimeErrors=${JSON.stringify(cdp.runtimeErrors)} ConsoleErrors=${JSON.stringify(cdp.consoleErrors.slice(0, 5))}`);
}

async function setInputValue(cdp, selector, value) {
  const ok = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) return false;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    el.focus();
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  })()`);
  assert.equal(ok, true, `Input not found: ${selector}`);
}

async function clickEl(cdp, selector, label = selector) {
  const ok = await cdp.evaluate(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el || el.disabled) return false;
    el.click();
    return true;
  })()`);
  assert.equal(ok, true, `Clickable element not found or disabled: ${label}`);
}

async function clickButtonByText(cdp, pattern) {
  const ok = await cdp.evaluate(`(() => {
    const re = new RegExp(${JSON.stringify(pattern)}, 'i');
    const btns = Array.from(document.querySelectorAll('button'));
    const match = btns.find((b) => !b.disabled && re.test((b.innerText || b.textContent || '').trim()));
    if (!match) return false;
    match.click();
    return true;
  })()`);
  assert.equal(ok, true, `Button matching /${pattern}/i not found or disabled`);
}

async function checkViewports(cdp, pathLabel, urlPath) {
  const viewports = [
    { width: 360, height: 800, mobile: true },
    { width: 390, height: 844, mobile: true },
    { width: 768, height: 1024, mobile: false },
    { width: 1280, height: 800, mobile: false },
  ];
  const results = [];
  await cdp.send('Page.navigate', { url: `${VITE_URL}${urlPath}` });
  await waitFor(cdp, 'document.readyState === "complete" && (document.body?.innerText || "").length > 40', `${pathLabel} ready`);
  for (const vp of viewports) {
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: vp.width,
      height: vp.height,
      deviceScaleFactor: 1,
      mobile: vp.mobile,
    });
    await sleep(300);
    const metrics = await cdp.evaluate('({ scrollW: document.documentElement.scrollWidth, innerW: window.innerWidth })');
    assert.ok(
      metrics.scrollW <= metrics.innerW + 4,
      `Horizontal overflow on ${pathLabel} at ${vp.width}px: scrollWidth=${metrics.scrollW}, innerWidth=${metrics.innerW}`
    );
    results.push(`${vp.width}x${vp.height}:${metrics.scrollW}/${metrics.innerW}`);
  }
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  return results;
}

async function main() {
  assert.equal(fs.existsSync(CHROME_PATH), true, `Chrome not found at ${CHROME_PATH}`);
  await waitForHttp(`${LOCAL_SB}/auth/v1/health`, 8000);

  VITE_PORT = await getFreePort();
  VITE_URL = `http://127.0.0.1:${VITE_PORT}`;
  MOCK_PORT = await getFreePort();
  MOCK_URL = `http://127.0.0.1:${MOCK_PORT}`;
  CDP_PORT = await getFreePort();

  let capMode = 'error502'; // 'error502' | 'warmupHtml' | 'ok'
  let capCalls = 0;
  let otpCalls = 0;

  const mockServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || '/', MOCK_URL);
    res.setHeader('Access-Control-Allow-Origin', VITE_URL);
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
    if (req.method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    if (reqUrl.pathname === '/api/auth/capabilities') {
      capCalls += 1;
      if (capMode === 'error502') {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Upstream unavailable' }));
        return;
      }
      if (capMode === 'warmupHtml') {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end('<html><body>Service waking up</body></html>');
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        phoneAuthEnabled: true,
        mode: 'connectotp_live',
        provider: 'connectotp',
        simulated: false,
        otpLength: 6,
        resendCooldownSeconds: 30,
        paymentsEnabled: false,
      }));
      return;
    }
    if (reqUrl.pathname.includes('otp') || reqUrl.pathname.includes('sms')) {
      otpCalls += 1;
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'No live OTP allowed in local browser test' }));
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ paymentsEnabled: false, status: 'ok' }));
  });

  await new Promise((resolve) => mockServer.listen(MOCK_PORT, '127.0.0.1', resolve));

  const tmpDist = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-p163-dist-'));
  const viteEntry = path.join(appDir, 'node_modules/vite/bin/vite.js');
  execFileSync(
    process.execPath,
    [viteEntry, 'build', '--config', 'vite.config.ts', '--outDir', tmpDist, '--emptyOutDir'],
    {
      cwd: appDir,
      env: {
        ...process.env,
        PORT: String(VITE_PORT),
        VITE_ENABLE_LIVE: 'true',
        VITE_SUPABASE_URL: LOCAL_SB,
        VITE_SUPABASE_PUBLISHABLE_KEY: ANON_KEY,
        VITE_API_BASE_URL: MOCK_URL,
        VITE_API_URL: MOCK_URL,
        VITE_PAYMENTS_ENABLED: 'false',
        VITE_ISOLATED_LOCAL_ONLY: 'true',
        FLEETWALA_ALLOW_LOCAL_BUILD: 'true',
      },
      stdio: 'pipe',
    }
  );

  const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.mjs': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.woff2': 'font/woff2',
  };

  const staticServer = http.createServer((req, res) => {
    const reqPath = new URL(req.url || '/', VITE_URL).pathname;
    const safeRel = path.normalize(decodeURIComponent(reqPath)).replace(/^(\.\.(\/|\\|$))+/, '');
    let filePath = path.join(tmpDist, safeRel);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(tmpDist, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    fs.createReadStream(filePath).pipe(res);
  });

  await new Promise((resolve) => staticServer.listen(VITE_PORT, '127.0.0.1', resolve));

  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fw-p163-chrome-'));
  let chromeProc;
  let cdp;
  const createdUsers = [];
  const createdOrgs = [];

  try {
    await waitForHttp(`${VITE_URL}/`, 10000);

    chromeProc = spawn(
      CHROME_PATH,
      [
        '--headless=new',
        `--remote-debugging-port=${CDP_PORT}`,
        `--user-data-dir=${userDataDir}`,
        '--disable-gpu',
        '--no-sandbox',
        '--disable-extensions',
        '--window-size=1280,800',
        'about:blank',
      ],
      { stdio: 'ignore' }
    );

    await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/version`, 15000);
    const targetsRes = await fetch(`http://127.0.0.1:${CDP_PORT}/json`);
    const targets = await targetsRes.json();
    const pageTarget = targets.find((t) => t.type === 'page');
    assert.ok(pageTarget?.webSocketDebuggerUrl, 'No Chrome page target found');

    cdp = createCdpClient(pageTarget.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Page.enable');
    await cdp.send('Network.enable');

    const summary = {};

    // (a) Unauthenticated direct routes render cleanly with zero runtime exceptions
    for (const route of ['/employer', '/employer/company', '/onboarding/employer', '/verify-mobile?next=%2Femployer']) {
      cdp.clearErrors();
      await cdp.send('Page.navigate', { url: `${VITE_URL}${route}` });
      await waitFor(cdp, 'document.getElementById("root") && (document.body?.innerText || "").trim().length > 30', `unauth ${route}`);
      assert.equal(cdp.runtimeErrors.length, 0, `Uncaught exception on unauth ${route}: ${cdp.runtimeErrors.join('; ')}`);
    }
    summary.unauth_direct_routes = 'PASS';

    // Create disposable local test accounts
    const tag = Date.now().toString().slice(-6);
    const pw = 'FwP163Browser!2026#';
    const unvEmail = `p163-br-unv-${tag}@example.test`;
    const verEmail = `p163-br-ver-${tag}@example.test`;
    const phoneVer = `919879${tag}`;

    const mkUser = async (email, fullName) => {
      const { data, error } = await sbAdmin.auth.admin.createUser({
        email,
        password: pw,
        email_confirm: true,
        user_metadata: { role: 'employer', full_name: fullName },
      });
      assert.equal(error, null, `createUser failed: ${error?.message}`);
      createdUsers.push(data.user.id);
      return data.user.id;
    };

    await mkUser(unvEmail, 'Browser Unverified Recruiter');
    const verId = await mkUser(verEmail, 'Browser Verified Recruiter');
    psql(`UPDATE auth.users SET phone = '${phoneVer}', phone_confirmed_at = now() WHERE id = '${verId}'::uuid;`);

    const signInViaLoginUi = async (email, label) => {
      cdp.clearErrors();
      await cdp.send('Page.navigate', { url: `${VITE_URL}/login` });
      await waitFor(cdp, '!!document.querySelector("input[type=email]")', `${label} login email input`);
      await setInputValue(cdp, 'input[type="email"]', email);
      await setInputValue(cdp, 'input[type="password"]', pw);
      await clickButtonByText(cdp, '^Sign in$|^साइन इन');
    };

    // (b) Unverified recruiter -> /employer -> lands on /verify-mobile?next=%2Fonboarding%2Femployer (no dashboard flash)
    capMode = 'error502';
    capCalls = 0;
    otpCalls = 0;
    await signInViaLoginUi(unvEmail, 'unverified');
    await waitFor(
      cdp,
      'location.pathname === "/verify-mobile" && (document.body.innerText.includes("Could not reach") || document.body.innerText.includes("कनेक्ट नहीं"))',
      'unverified recruiter routed to /verify-mobile with 502 error'
    );
    assert.ok(await cdp.evaluate('!document.querySelector("[data-testid=\\"nav-employer-overview\\"]")'), 'Employer dashboard must NOT flash');
    const callsAfter502 = capCalls;
    assert.ok(callsAfter502 >= 1, 'Expected at least 1 capabilities call on 502');
    assert.equal(otpCalls, 0, 'Retry/initial check must never send OTP');

    // Switch to warmup HTML -> click Retry -> verify tailored warmup message, still 0 OTP calls
    capMode = 'warmupHtml';
    await clickEl(cdp, '[data-testid="retry-otp-service"]', 'Retry OTP service (warmup HTML)');
    await waitFor(
      cdp,
      'document.body.innerText.includes("warming up") || document.body.innerText.includes("शुरू हो रही")',
      'warmup HTML message after retry'
    );
    assert.ok(capCalls > callsAfter502, 'Retry must re-fetch /api/auth/capabilities');
    const callsAfterWarmup = capCalls;
    assert.equal(otpCalls, 0, 'Retry on warmup HTML must never send OTP');

    // Direct /employer attempt while unverified must bounce back to /verify-mobile
    await cdp.send('Page.navigate', { url: `${VITE_URL}/employer` });
    await waitFor(
      cdp,
      'location.pathname === "/verify-mobile"',
      'direct /employer redirects unverified recruiter to /verify-mobile'
    );

    // Wait for Retry button while warmupHtml is active, then switch to 200 OK JSON and click Retry
    await waitFor(cdp, '!!document.querySelector("[data-testid=\\"retry-otp-service\\"]")', 'Retry button visible');
    capMode = 'ok';
    await clickEl(cdp, '[data-testid="retry-otp-service"]', 'Retry OTP service (200 OK)');
    await waitFor(
      cdp,
      '!!document.querySelector("input[type=tel]") || document.body.innerText.includes("Send OTP") || document.body.innerText.includes("OTP भेजें")',
      'OTP form renders after recovery'
    );
    assert.ok(capCalls > callsAfterWarmup, 'Retry must re-fetch capabilities and recover');
    assert.equal(otpCalls, 0, 'Recovering capabilities must never auto-send OTP');
    assert.equal(cdp.runtimeErrors.length, 0, `Runtime errors in unverified flow: ${cdp.runtimeErrors.join('; ')}`);
    summary.unverified_retry_and_recovery = { status: 'PASS', capCalls, otpCalls };

    // Viewport checks on /verify-mobile
    summary.viewports_verify_mobile = await checkViewports(cdp, '/verify-mobile', '/verify-mobile?next=%2Femployer');

    // Sign out unverified recruiter cleanly before second account in same browser
    await cdp.evaluate('localStorage.clear(); sessionStorage.clear(); true;');
    await cdp.send('Network.clearBrowserCookies');

    // (c) Verified recruiter (NO org) -> /employer -> /onboarding/employer -> register -> persist & reload /employer/company -> /employer/jobs
    const orgName = `FleetWala Test Logistics ${tag}`;
    const orgAddress = `Plot 42 Dwarka Sector 12 Hub ${tag}`;
    const orgWebsite = 'https://fleetwala-test.example';

    await signInViaLoginUi(verEmail, 'verified');
    await waitFor(cdp, 'location.pathname === "/onboarding/employer" && !!document.querySelector("[data-testid=\\"input-org-contact-name\\"]")', 'verified recruiter redirected to /onboarding/employer');
    await sleep(300);

    // Also test viewport checks on /onboarding/employer before filling
    summary.viewports_onboarding = await checkViewports(cdp, '/onboarding/employer', '/onboarding/employer');
    await waitFor(cdp, '!!document.querySelector("[data-testid=\\"input-org-contact-name\\"]")', 'step 1 contact name input');

    // Step 1
    await setInputValue(cdp, '[data-testid="input-org-contact-name"]', 'Browser Verified Recruiter');
    await clickButtonByText(cdp, '^Continue$');

    // Step 2
    await waitFor(cdp, '!!document.querySelector("[data-testid=\\"input-org-name\\"]")', 'step 2 org name input');
    await setInputValue(cdp, '[data-testid="input-org-name"]', orgName);
    await setInputValue(cdp, '[data-testid="input-org-address"]', orgAddress);
    await setInputValue(cdp, '[data-testid="input-org-website"]', orgWebsite);
    await clickButtonByText(cdp, '^Continue$');

    // Step 3 (Hiring scope defaults already valid)
    await waitFor(cdp, 'document.body.innerText.includes("Estimated Monthly Hiring Requirement")', 'step 3 hiring scope');
    await clickButtonByText(cdp, '^Continue$');

    // Step 4 (Pledge)
    await waitFor(cdp, '!!document.querySelector("input[type=checkbox]")', 'step 4 pledge checkbox');
    await clickEl(cdp, 'input[type="checkbox"]', 'Zero-fee pledge checkbox');
    await clickButtonByText(cdp, '^Continue$');

    // Step 5 (Submit)
    await waitFor(cdp, '!!document.querySelector("[data-testid=\\"button-complete-employer-onboarding\\"]")', 'step 5 submit button');
    await clickEl(cdp, '[data-testid="button-complete-employer-onboarding"]', 'Register company button');

    await waitFor(
      cdp,
      'location.pathname === "/employer" && document.body.innerText.length > 80',
      'redirected to /employer after registration',
      20000
    );

    const orgIdRow = psql(`SELECT id FROM public.employers WHERE created_by = '${verId}'::uuid ORDER BY created_at DESC LIMIT 1;`);
    assert.ok(orgIdRow, 'Employer org row must exist in isolated local DB');
    createdOrgs.push(orgIdRow);

    await waitFor(
      cdp,
      'document.body.innerText.includes("Pending") || document.body.innerText.includes("सत्यापन") || document.body.innerText.includes("verification")',
      'pending verification banner on /employer',
      45000
    );

    // Navigate to /employer/company -> FULL PAGE RELOAD -> assert hydrated fields match DB
    await cdp.send('Page.navigate', { url: `${VITE_URL}/employer/company` });
    await waitFor(
      cdp,
      `Array.from(document.querySelectorAll('input')).some((el) => el.value === ${JSON.stringify(orgName)})`,
      'company name hydrated on /employer/company'
    );
    await cdp.send('Page.reload', { ignoreCache: true });
    await waitFor(
      cdp,
      `Array.from(document.querySelectorAll('input')).some((el) => el.value === ${JSON.stringify(orgName)}) &&
       Array.from(document.querySelectorAll('input')).some((el) => el.value === ${JSON.stringify(orgAddress)}) &&
       Array.from(document.querySelectorAll('input')).some((el) => el.value === ${JSON.stringify(orgWebsite)})`,
      'all saved company fields persisted and hydrated after full reload',
      15000
    );
    summary.company_profile_reload_persisted = 'PASS';

    // Viewport checks on /employer/company
    summary.viewports_employer_company = await checkViewports(cdp, '/employer/company', '/employer/company');

    // Navigate to /employer/jobs -> verify pending approval banner / first job UI renders cleanly
    await cdp.send('Page.navigate', { url: `${VITE_URL}/employer/jobs` });
    await waitFor(
      cdp,
      '(document.body.innerText.includes("Pending") || document.body.innerText.includes("सत्यापन") || document.body.innerText.includes("approval")) && (document.body.innerText.includes("Post") || document.body.innerText.includes("Jobs"))',
      '/employer/jobs pending approval banner and job UI'
    );
    assert.equal(cdp.runtimeErrors.length, 0, `Runtime errors in verified flow: ${cdp.runtimeErrors.join('; ')}`);
    summary.employer_jobs_pending_banner = 'PASS';

    console.log(JSON.stringify({ FW_P16_3_BROWSER_E2E: 'PASS', ...summary }, null, 2));
  } finally {
    cdp?.close();
    killTree(chromeProc);
    try { staticServer?.closeAllConnections?.(); staticServer?.close(); } catch { /* ignore */ }
    try { mockServer?.closeAllConnections?.(); mockServer?.close(); } catch { /* ignore */ }
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch { /* ignore */ }
    try { fs.rmSync(tmpDist, { recursive: true, force: true }); } catch { /* ignore */ }

    // Clean up disposable local Supabase rows only
    for (const orgId of createdOrgs) {
      try {
        psql(`
          DELETE FROM public.audit_log WHERE entity_id = '${orgId}';
          DELETE FROM public.employer_memberships WHERE employer_id = '${orgId}'::uuid;
          DELETE FROM public.employers WHERE id = '${orgId}'::uuid;
        `);
      } catch { /* best-effort local cleanup */ }
    }
    for (const uid of createdUsers) {
      try { await sbAdmin.auth.admin.deleteUser(uid); } catch { /* best-effort local cleanup */ }
    }
  }
}

main().catch((err) => {
  console.error('FW_P16_3_BROWSER_E2E: FAIL', err?.stack || err?.message || err);
  process.exit(1);
});
