import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

import User from "../models/User.js";
import { isEmailConfigured, sendPasswordResetEmail } from "../utils/email.js";

const signToken = (user) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar,
  bio: user.bio,
  role: user.role,
  provider: user.provider,
});

export const registerUser = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        message: "Name, email and password are required",
      });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase() });

    if (existingUser) {
      return res.status(400).json({
        message: "User already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
    });

    res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};

export const loginUser = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email?.toLowerCase() });

    if (!user) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (!isMatch) {
      return res.status(400).json({
        message: "Invalid email or password",
      });
    }

    res.status(200).json({
      token: signToken(user),
      user: publicUser(user),
    });
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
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

export const updateProfile = async (req, res) => {
  const allowed = ["name", "avatar", "bio", "role"];
  const updates = allowed.reduce((data, key) => {
    if (req.body[key] !== undefined) data[key] = req.body[key];
    return data;
  }, {});

  const user = await User.findByIdAndUpdate(req.user.id, updates, {
    new: true,
    runValidators: true,
  });

  if (!user) {
    return res.status(404).json({
      message: "User not found",
    });
  }

  res.status(200).json({
    message: "Profile updated",
    user: publicUser(user),
  });
};

const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

export const forgotPassword = async (req, res) => {
  try {
    const email = req.body.email?.trim().toLowerCase();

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
      console.log("Password reset email failed:", error.message)
    );

    res.json(reply);
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const resetPassword = async (req, res) => {
  try {
    const { password } = req.body;

    if (typeof password !== "string" || password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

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
      }
    );

    if (!user) {
      return res.status(400).json({ message: "Reset link is invalid or expired" });
    }

    res.json({ success: true, message: "Password reset successful" });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

export const googleOAuthPlaceholder = async (req, res) => {
  res.status(501).json({
    message:
      "Google OAuth is optional and not configured yet. Add a Google token verification flow to enable it.",
  });
};
