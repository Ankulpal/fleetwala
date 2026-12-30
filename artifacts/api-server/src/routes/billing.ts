import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import { getBillingStatus, isPaymentsEnabled } from "../lib/feature-flags";
import { logger } from "../lib/logger";

export interface CreateBillingRouterOptions {
  getEnv?: () => NodeJS.ProcessEnv;
}

export function createBillingRouter(options: CreateBillingRouterOptions = {}): IRouter {
  const router: IRouter = Router();
  const getEnv = options.getEnv ?? (() => process.env);

  // Public read-only status endpoint so clients can render accurate free-access status
  router.get("/billing/status", (_req: Request, res: Response) => {
    res.json(getBillingStatus(getEnv()));
  });

  // Strict server-side gate blocking all payment operations whenever PAYMENTS_ENABLED !== "true"
  const blockWhenPaymentsDisabled = (req: Request, res: Response, next: NextFunction) => {
    if (!isPaymentsEnabled(getEnv())) {
      logger.warn(
        { method: req.method, path: req.originalUrl?.split("?")[0] },
        "Blocked payment API request while PAYMENTS_ENABLED=false",
      );
      res.status(403).json({
        error: "Payments are currently disabled. All core hiring features are free during launch.",
        code: "PAYMENTS_DISABLED",
        paymentsEnabled: false,
      });
      return;
    }
    next();
  };

  const disabledPaths = [
    "/billing/checkout",
    "/billing/subscribe",
    "/billing/orders",
    "/billing/invoices",
    "/billing/webhook",
    "/payments",
  ];

  for (const basePath of disabledPaths) {
    router.all(basePath, blockWhenPaymentsDisabled);
    router.all(`${basePath}/*splat`, blockWhenPaymentsDisabled);
  }

  // Even if someone enables PAYMENTS_ENABLED in the future without configuring a gateway adapter,
  // fail closed cleanly instead of ever faking a successful transaction.
  const notConfigured = (_req: Request, res: Response) => {
    res.status(503).json({
      error: "Payment provider integration is not configured on this server.",
      code: "PAYMENT_PROVIDER_NOT_CONFIGURED",
      paymentsEnabled: true,
    });
  };

  for (const basePath of disabledPaths) {
    router.all(basePath, notConfigured);
    router.all(`${basePath}/*splat`, notConfigured);
  }

  return router;
}

export default createBillingRouter();
