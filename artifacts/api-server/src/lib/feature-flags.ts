/**
 * Centralized server-controlled feature flags for FleetWala.
 *
 * Payments are STRICTLY DISABLED during launch unless PAYMENTS_ENABLED
 * is explicitly set to the exact string "true" in the server environment.
 */

export function isPaymentsEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.PAYMENTS_ENABLED === "true";
}

export interface BillingStatusPayload {
  paymentsEnabled: boolean;
  mode: "free_access" | "paid";
  checkoutEnabled: boolean;
  subscriptionsEnabled: boolean;
  invoicesEnabled: boolean;
  paidJobPostingRequired: boolean;
  automaticChargesEnabled: boolean;
  backgroundBillingEnabled: boolean;
  message: string;
}

export function getBillingStatus(env: NodeJS.ProcessEnv = process.env): BillingStatusPayload {
  const enabled = isPaymentsEnabled(env);
  if (!enabled) {
    return {
      paymentsEnabled: false,
      mode: "free_access",
      checkoutEnabled: false,
      subscriptionsEnabled: false,
      invoicesEnabled: false,
      paidJobPostingRequired: false,
      automaticChargesEnabled: false,
      backgroundBillingEnabled: false,
      message: "Payments are disabled. All core hiring features are available free of charge during launch.",
    };
  }
  return {
    paymentsEnabled: true,
    mode: "paid",
    checkoutEnabled: true,
    subscriptionsEnabled: true,
    invoicesEnabled: true,
    paidJobPostingRequired: true,
    automaticChargesEnabled: false,
    backgroundBillingEnabled: false,
    message: "Payments are enabled.",
  };
}
