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

// Uploads are read into memory and processed, so they are kept few. Must run after `protect`.
export const uploadLimiter = limiter(10, "Too many uploads. Please try again in a few minutes.", {
  keyGenerator: (req) => req.user.id,
});

// Test runs use the user's own GitHub minutes. Must run after `protect`.
export const runLimiter = limiter(10, "Too many test runs. Please try again in a few minutes.", {
  keyGenerator: (req) => req.user.id,
});

// Protects the paid AI and code execution quotas. Must run after `protect`.
export const aiLimiter = limiter(30, "AI limit reached. Please try again in a few minutes.", {
  keyGenerator: (req) => req.user.id,
});
