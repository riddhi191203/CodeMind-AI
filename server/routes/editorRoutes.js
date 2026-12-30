import express from "express";

import { runCode } from "../controllers/editorController.js";
import protect from "../middleware/authMiddleware.js";
import { aiLimiter } from "../middleware/rateLimiters.js";

const router = express.Router();

router.post("/run", protect, aiLimiter, runCode);

export default router;
