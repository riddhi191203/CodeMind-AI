import express from "express";

import { sendMessage } from "../controllers/chatController.js";
import protect from "../middleware/authMiddleware.js";

import { aiLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { chatBody } from "../validators/schemas.js";

const router = express.Router();

router.post("/", protect, aiLimiter, validate(chatBody), sendMessage);

export default router;
