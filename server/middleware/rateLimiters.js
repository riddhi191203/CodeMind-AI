import rateLimit from "express-rate-limit";

const limiter = (limit, message, options = {}) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    message: { success: false, message },
    standardHeaders: "draft-7",
    legacyHeaders: false,
    ...options,
  });

export const apiLimiter = limiter(300, "Too many requests. Please try again later.");

export const authLimiter = limiter(20, "Too many attempts. Please try again in 15 minutes.");

// Protects the paid AI and code execution quotas. Must run after `protect`.
export const aiLimiter = limiter(30, "AI limit reached. Please try again in a few minutes.", {
  keyGenerator: (req) => req.user.id,
});
