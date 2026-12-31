import express from "express";
import { z } from "zod";

import protect from "../../middleware/authMiddleware.js";
import dailyLimit from "../../middleware/dailyLimit.js";
import requireVerified from "../../middleware/requireVerified.js";
import { aiLimiter, uploadLimiter } from "../../middleware/rateLimiters.js";
import validate from "../../middleware/validate.js";
import { GitHubError } from "./api.js";
import { githubConfigured } from "./config.js";
import * as controller from "./controller.js";
import * as pulls from "./pulls.js";

const text = z.string({ error: "Invalid request" }).min(1, "Invalid request").max(600, "Invalid request");

const router = express.Router();
router.use(protect);

// Says whether the feature is set up, so it answers even when it isn't.
router.get("/status", controller.status);

router.use((req, res, next) =>
  githubConfigured() ? next() : res.status(404).json({ success: false, message: "GitHub is not set up" })
);

router.get("/connect-url", requireVerified, controller.connectUrls);
router.post("/connect", requireVerified, validate(z.object({ code: text, state: text })), controller.connect);
router.delete("/connection", controller.disconnect);
router.get("/repositories", controller.listRepositories);
router.post(
  "/import",
  requireVerified,
  uploadLimiter,
  validate(z.object({ installationId: z.number({ error: "Invalid request" }), fullName: text })),
  dailyLimit("upload"),
  controller.importRepository
);
// Syncing calls no AI and replaces files rather than adding them, so only the rate limit applies.
router.post("/projects/:id/sync", requireVerified, uploadLimiter, controller.syncNow);

const PULLS = "/projects/:id/pulls";
router.get(PULLS, pulls.loadRepository, pulls.listPulls);
router.get(`${PULLS}/:number`, pulls.loadRepository, pulls.getPull);
router.post(
  `${PULLS}/:number/review`,
  requireVerified,
  aiLimiter,
  validate(z.object({ paths: z.array(z.string().max(400)).max(300).optional() })),
  pulls.loadRepository,
  dailyLimit("ai"),
  pulls.reviewPull
);
router.post(
  `${PULLS}/:number/publish`,
  requireVerified,
  aiLimiter,
  validate(z.object({ commentIds: z.array(z.string().max(10)).max(50), summary: z.string().max(3000).optional() })),
  pulls.loadRepository,
  pulls.publishReview
);

// GitHub's refusals are not server faults.
router.use((error, req, res, next) => {
  if (!(error instanceof GitHubError)) return next(error);
  req.log.warn({ status: error.githubStatus }, "GitHub request failed");

  if (error.rateLimited) {
    return res.status(429).json({ success: false, message: "GitHub's request limit is reached. Try again later." });
  }
  res.status(502).json({
    success: false,
    message: "GitHub refused the request. Check the app's repository access, then connect again.",
  });
});

export default router;
