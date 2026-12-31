import { consume } from "../utils/usage.js";

const NAMES = { ai: "AI requests", run: "code runs", upload: "uploads" };

// Must run after `protect`. A request that fails is not counted.
const dailyLimit = (kind) => async (req, res, next) => {
  const result = await consume(req.user.id, kind);

  if (!result.ok) {
    return res.status(429).json({
      success: false,
      message:
        result.reason === "user"
          ? `You've used today's ${result.limit} ${NAMES[kind]}. The count resets at midnight UTC.`
          : `The app has reached today's limit for ${NAMES[kind]}. Please try again tomorrow.`,
    });
  }

  res.on("finish", () => {
    if (res.statusCode >= 400) {
      result.refund().catch((error) => req.log.error({ err: error }, "Could not refund usage"));
    }
  });
  next();
};

export default dailyLimit;
