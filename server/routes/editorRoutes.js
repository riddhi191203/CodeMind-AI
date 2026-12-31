import express from "express";

import { runCode } from "../controllers/editorController.js";
import protect from "../middleware/authMiddleware.js";
import { aiLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { runBody } from "../validators/schemas.js";

const router = express.Router();

router.post("/run", protect, aiLimiter, validate(runBody), runCode);

export default router;
