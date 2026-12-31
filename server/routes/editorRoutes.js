import express from "express";

import { runCode } from "../controllers/editorController.js";
import protect from "../middleware/authMiddleware.js";
import dailyLimit from "../middleware/dailyLimit.js";
import requireVerified from "../middleware/requireVerified.js";
import { aiLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { runBody } from "../validators/schemas.js";

const router = express.Router();

router.post("/run", protect, requireVerified, aiLimiter, validate(runBody), dailyLimit("run"), runCode);

export default router;
