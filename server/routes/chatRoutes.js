import express from "express";

import { sendMessage } from "../controllers/chatController.js";
import protect from "../middleware/authMiddleware.js";

import { aiLimiter } from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/", protect, aiLimiter, sendMessage);

export default router;
