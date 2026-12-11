import { Router } from "express";
import { getDailySummary, getEarlyWarning } from "../controllers/aiController.js";
import { dailySummarySchema, earlyWarningSchema, validate } from "../validators/aiValidator.js";

const router = Router();

router.post("/early-warning", validate(earlyWarningSchema), getEarlyWarning);
router.post("/daily-summary", validate(dailySummarySchema), getDailySummary);

export default router;
