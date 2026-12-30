import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import express from "express";
import { createBillingRouter } from "./billing";
import { getBillingStatus, isPaymentsEnabled } from "../lib/feature-flags";

async function withServer(
  env: NodeJS.ProcessEnv,
  fn: (baseUrl: string) => Promise<void>,
) {
  const app = express();
  app.use(express.json());
  app.use("/api", createBillingRouter({ getEnv: () => env }));
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const addr = server.address() as { port: number };
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test("isPaymentsEnabled strictly defaults to false unless PAYMENTS_ENABLED === 'true'", () => {
  assert.equal(isPaymentsEnabled({}), false);
  assert.equal(isPaymentsEnabled({ PAYMENTS_ENABLED: "false" }), false);
  assert.equal(isPaymentsEnabled({ PAYMENTS_ENABLED: "1" }), false);
  assert.equal(isPaymentsEnabled({ PAYMENTS_ENABLED: "TRUE" }), false);
  assert.equal(isPaymentsEnabled({ PAYMENTS_ENABLED: "true" }), true);

  const status = getBillingStatus({ PAYMENTS_ENABLED: "false" });
  assert.equal(status.paymentsEnabled, false);
  assert.equal(status.mode, "free_access");
  assert.equal(status.checkoutEnabled, false);
  assert.equal(status.subscriptionsEnabled, false);
  assert.equal(status.invoicesEnabled, false);
  assert.equal(status.paidJobPostingRequired, false);
  assert.equal(status.automaticChargesEnabled, false);
  assert.equal(status.backgroundBillingEnabled, false);
});

test("GET /api/billing/status returns free_access and all payment endpoints return 403 when disabled", async () => {
  await withServer({ PAYMENTS_ENABLED: "false" }, async (baseUrl) => {
    const statusRes = await fetch(`${baseUrl}/api/billing/status`);
    assert.equal(statusRes.status, 200);
    const body = (await statusRes.json()) as Record<string, unknown>;
    assert.equal(body.paymentsEnabled, false);
    assert.equal(body.mode, "free_access");
    assert.equal(body.checkoutEnabled, false);

    const blockedChecks: Array<[string, string]> = [
      ["POST", "/api/billing/checkout"],
      ["POST", "/api/billing/subscribe"],
      ["GET", "/api/billing/orders"],
      ["POST", "/api/billing/orders"],
      ["GET", "/api/billing/invoices/inv_123"],
      ["POST", "/api/billing/webhook"],
      ["POST", "/api/payments/create-order"],
      ["GET", "/api/payments/history"],
      ["PUT", "/api/payments/subscription"],
      ["DELETE", "/api/payments/card/123"],
    ];

    for (const [method, path] of blockedChecks) {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: { "Content-Type": "application/json" },
        body: method === "GET" || method === "DELETE" ? undefined : JSON.stringify({ amount: 99 }),
      });
      assert.equal(res.status, 403, `Expected 403 for ${method} ${path}`);
      const json = (await res.json()) as { code?: string; paymentsEnabled?: boolean };
      assert.equal(json.code, "PAYMENTS_DISABLED");
      assert.equal(json.paymentsEnabled, false);
    }
  });
});

test("Even when PAYMENTS_ENABLED=true without gateway credentials, endpoints fail closed (503) instead of faking success", async () => {
  await withServer({ PAYMENTS_ENABLED: "true" }, async (baseUrl) => {
    const res = await fetch(`${baseUrl}/api/billing/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 99 }),
    });
    assert.equal(res.status, 503);
    const json = (await res.json()) as { code?: string };
    assert.equal(json.code, "PAYMENT_PROVIDER_NOT_CONFIGURED");
  });
});
