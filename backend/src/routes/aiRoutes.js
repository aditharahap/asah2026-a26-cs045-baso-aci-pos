import { Router } from "express";
import { getDailySummary, getEarlyWarning } from "../controllers/aiController.js";
import { chat } from "../controllers/chatController.js";
import { chatSchema, dailySummarySchema, earlyWarningSchema, validate } from "../validators/aiValidator.js";

const router = Router();

router.post("/early-warning", validate(earlyWarningSchema), getEarlyWarning);
router.post("/daily-summary", validate(dailySummarySchema), getDailySummary);
router.post("/chat", validate(chatSchema), chat);

export default router;
