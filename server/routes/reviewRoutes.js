import express from "express";

import {
  analyzeComplexity,
  compareReviews,
  deleteReview,
  downloadReview,
  formatCode,
  getReviewById,
  getReviewHistory,
  getReviewStats,
  getSharedReview,
  getSupportedLanguages,
  refactorCode,
  reviewCode,
  shareReview,
  solveError,
  translateCode,
  unshareReview,
} from "../controllers/reviewController.js";

import upload from "../middleware/uploadMiddleware.js";
import protect from "../middleware/authMiddleware.js";
import dailyLimit from "../middleware/dailyLimit.js";
import requireVerified from "../middleware/requireVerified.js";
import validateId from "../middleware/validateId.js";
import { aiLimiter } from "../middleware/rateLimiters.js";
import validate from "../middleware/validate.js";
import { compareBody, reviewBody } from "../validators/schemas.js";

const router = express.Router();
const ai = [protect, requireVerified, aiLimiter, upload.single("file"), validate(reviewBody), dailyLimit("ai")];

router.get("/languages", getSupportedLanguages);
router.get("/shared/:shareId", getSharedReview);

router.post("/analyze", ai, reviewCode);
router.post("/error-solver", ai, solveError);
router.post("/refactor", ai, refactorCode);
router.post("/complexity", ai, analyzeComplexity);
router.post("/format", ai, formatCode);
router.post("/translate", protect, requireVerified, aiLimiter, dailyLimit("ai"), translateCode);

router.get("/history", protect, getReviewHistory);
router.get("/stats", protect, getReviewStats);
router.post("/compare", protect, validate(compareBody), compareReviews);
router.get("/:id/download", protect, validateId, downloadReview);
router.post("/:id/share", protect, validateId, shareReview);
router.delete("/:id/share", protect, validateId, unshareReview);
router.get("/:id", protect, validateId, getReviewById);
router.delete("/:id", protect, validateId, deleteReview);

export default router;
