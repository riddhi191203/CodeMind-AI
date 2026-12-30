import express from "express";

import {
  changePassword,
  deleteAccount,
  forgotPassword,
  getProfile,
  googleOAuthPlaceholder,
  loginUser,
  registerUser,
  resetPassword,
  updateProfile,
} from "../controllers/authController.js";

import { authLimiter } from "../middleware/rateLimiters.js";
import protect from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", authLimiter, registerUser);
router.post("/login", authLimiter, loginUser);
router.post("/google", googleOAuthPlaceholder);
router.post("/forgot-password", authLimiter, forgotPassword);
router.put("/reset-password/:token", authLimiter, resetPassword);
router.get("/profile", protect, getProfile);
router.put("/profile", protect, updateProfile);

router.put("/password", protect, authLimiter, changePassword);
router.delete("/account", protect, authLimiter, deleteAccount);

export default router;
