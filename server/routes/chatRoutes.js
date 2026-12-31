import express from "express";

import { sendMessage } from "../controllers/chatController.js";
import protect from "../middleware/authMiddleware.js";
import dailyLimit from "../middleware/dailyLimit.js";
import requireVerified from "../middleware/requireVerified.js";

import { aiLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { chatBody } from "../validators/schemas.js";

const router = express.Router();

router.post("/", protect, requireVerified, aiLimiter, validate(chatBody), dailyLimit("ai"), sendMessage);

export default router;
