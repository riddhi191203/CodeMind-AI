import crypto from "crypto";

import { isEmailConfigured, sendVerificationEmail } from "./email.js";
import logger from "./logger.js";
import { consume } from "./usage.js";

export const VERIFY_LIFETIME_MS = 24 * 60 * 60 * 1000;

export const hashToken = (token) => crypto.createHash("sha256").update(token).digest("hex");

// Accounts made before verification existed have no `emailVerified` field and
// stay verified. Without an email service nobody could confirm, so nothing is required.
export const isVerified = (user) => user.emailVerified !== false || !isEmailConfigured();

// Stores a new token on the user and emails the link. Returns false if today's
// email allowance is used up.
export const startVerification = async (user) => {
  if (!(await consume(String(user._id), "verify-email")).ok) return false;

  const token = crypto.randomBytes(32).toString("hex");
  user.verifyToken = hashToken(token);
  user.verifyExpires = new Date(Date.now() + VERIFY_LIFETIME_MS);
  await user.save();

  // Not awaited: the account exists whether or not the email goes out.
  sendVerificationEmail({ to: user.email, name: user.name, token }).catch((error) =>
    logger.error({ err: error }, "Verification email failed")
  );
  return true;
};
