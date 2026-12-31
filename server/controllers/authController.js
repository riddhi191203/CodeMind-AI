import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import Review from "../models/Review.js";
import { removeUserProjects } from "../modules/projects/remove.js";
import User from "../models/User.js";
import { passwordProblem } from "../utils/password.js";
import { isEmailConfigured, sendPasswordResetEmail } from "../utils/email.js";
import logger from "../utils/logger.js";

const signToken = (user) =>
  jwt.sign({ id: user._id, tv: user.tokenVersion || 0 }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  bio: user.bio,
  role: user.role,
  provider: user.provider,
  createdAt: user.createdAt,
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Request bodies are untrusted: anything that is not a string counts as empty.
const text = (value) => (typeof value === "string" ? value.trim() : "");

export const registerUser = async (req, res) => {
  try {
    const name = text(req.body.name);
    const email = text(req.body.email).toLowerCase();
    const { password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email and password are required" });
    }

    if (name.length > 80) {
      return res.status(400).json({ message: "Name must be at most 80 characters" });
    }

    if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: "Enter a valid email address" });
    }

    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ message: problem });

    if (await User.findOne({ email })) {
      return res.status(400).json({ message: "User already exists" });
    }

    const user = await User.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
    });

    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    req.log.error({ err: error }, "Registration failed");
    res.status(500).json({ message: "Server error" });
  }
};

export const loginUser = async (req, res) => {
  try {
    const email = text(req.body.email).toLowerCase();
    const { password } = req.body;

    const user = email && typeof password === "string" ? await User.findOne({ email }) : null;

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (error) {
    req.log.error({ err: error }, "Login failed");
    res.status(500).json({ message: "Server error" });
  }
};

export const getProfile = async (req, res) => {
  const user = await User.findById(req.user.id);

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  res.status(200).json({
    user: publicUser(user),
  });
};

const PROFILE_LIMITS = { name: 80, role: 80, bio: 500 };

export const updateProfile = async (req, res) => {
  const updates = {};

  for (const [key, limit] of Object.entries(PROFILE_LIMITS)) {
    if (req.body[key] === undefined) continue;

    const value = text(req.body[key]);
    if (value.length > limit) {
      return res.status(400).json({ message: `${key} must be at most ${limit} characters` });
    }
    updates[key] = value;
  }

  if (updates.name === "") {
    return res.status(400).json({ message: "Name is required" });
  }

  const user = await User.findByIdAndUpdate(req.user.id, updates, {
    returnDocument: "after",
    runValidators: true,
  });

  res.json({ message: "Profile updated", user: publicUser(user) });
};

const checkPassword = async (userId, password) => {
  const user = await User.findById(userId);
  const valid = typeof password === "string" && (await bcrypt.compare(password, user.password));
  return valid ? user : null;
};

export const changePassword = async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await checkPassword(req.user.id, currentPassword);
  if (!user) return res.status(400).json({ message: "Current password is incorrect" });

  const problem = passwordProblem(newPassword);
  if (problem) return res.status(400).json({ message: problem });

  if (newPassword === currentPassword) {
    return res.status(400).json({ message: "Choose a password you are not already using" });
  }

  user.password = await bcrypt.hash(newPassword, 10);
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  // Other devices are signed out; this one gets a fresh token.
  res.json({ message: "Password changed", token: signToken(user) });
};

export const deleteAccount = async (req, res) => {
  const user = await checkPassword(req.user.id, req.body.password);
  if (!user) return res.status(400).json({ message: "Password is incorrect" });

  await removeUserProjects(user._id);
  await Review.deleteMany({ user: user._id });
  await user.deleteOne();

  res.json({ message: "Account deleted" });
};

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const forgotPassword = async (req, res) => {
  try {
    const email = text(req.body.email).toLowerCase();

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    if (!isEmailConfigured()) {
      return res.status(503).json({ message: "Password reset is not available right now" });
    }

    // Same reply whether or not the account exists, so emails can't be probed.
    const reply = {
      success: true,
      message: "If an account exists for this email, a reset link has been sent.",
    };

    const user = await User.findOne({ email });
    if (!user) return res.json(reply);

    // One email per minute per account (a new token expires 15 minutes out).
    if (user.resetPasswordExpires > Date.now() + 14 * 60 * 1000) return res.json(reply);

    const token = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = hashToken(token);
    user.resetPasswordExpires = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    // Not awaited: response time shouldn't reveal whether the account exists.
    sendPasswordResetEmail({ to: user.email, name: user.name, token }).catch((error) =>
      logger.error({ err: error }, "Password reset email failed")
    );

    res.json(reply);
  } catch (error) {
    req.log.error({ err: error }, "Forgot password failed");
    res.status(500).json({ message: "Server error" });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;

    const problem = passwordProblem(password);
    if (problem) return res.status(400).json({ message: problem });

    const hashedPassword = await bcrypt.hash(password, 10);

    // Match and clear the token in one step, so a link works only once.
    const user = await User.findOneAndUpdate(
      {
        resetPasswordToken: hashToken(req.params.token),
        resetPasswordExpires: { $gt: new Date() },
      },
      {
        $set: { password: hashedPassword },
        $unset: { resetPasswordToken: 1, resetPasswordExpires: 1 },
        $inc: { tokenVersion: 1 },
      }
    );

    if (!user) {
      return res.status(400).json({ message: "Reset link is invalid or expired" });
    }

    res.json({ success: true, message: "Password reset successful" });
  } catch (error) {
    req.log.error({ err: error }, "Password reset failed");
    res.status(500).json({ message: "Server error" });
  }
};

export const googleOAuthPlaceholder = async (req, res) => {
  res.status(501).json({
    message:
      "Google OAuth is optional and not configured yet. Add a Google token verification flow to enable it.",
  });
};
