import { Router, type IRouter } from "express";
import healthRouter from "./health";
import smsHookRouter from "./sms-hook";
import billingRouter from "./billing";

const router: IRouter = Router();

router.use(healthRouter);
router.use(smsHookRouter);
router.use(billingRouter);

export default router;
