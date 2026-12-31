import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import editorRoutes from "./routes/editorRoutes.js";
import snippetRoutes from "./routes/snippetRoutes.js";
import protect from "./middleware/authMiddleware.js";
import { getActivity } from "./controllers/activityController.js";
import projectRoutes from "./modules/projects/routes.js";
import githubRoutes from "./modules/github/routes.js";
import { handleWebhook } from "./modules/github/webhook.js";
import { apiLimiter } from "./middleware/rateLimiters.js";
import requestLogger from "./middleware/requestLogger.js";
import mongoose from "mongoose";

const app = express();

// Behind Render's proxy: rate limit by the visitor's IP, not the proxy's.
app.set("trust proxy", 1);

app.use(requestLogger);
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
// For uptime checks, so it sits before the rate limit.
app.get("/health", (req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? "ok" : "database unavailable" });
});

// GitHub's messages are signed over the raw bytes and can pass 200 KB, so this
// comes before the body parser; being signed, it skips the per-visitor limit.
if (process.env.ENABLE_PROJECTS === "true") {
  app.post("/api/webhooks/github", express.raw({ type: () => true, limit: "5mb" }), handleWebhook);
}

app.use(apiLimiter);
app.use(express.json({ limit: "200kb" }));
app.use(express.urlencoded({ extended: true }));
// Express leaves the body undefined when a request has none.
app.use((req, res, next) => {
  req.body ??= {};
  next();
});

app.get("/", (req, res) => {
  res.json({ message: "CodeMind AI Server Running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/editor", editorRoutes);
app.use("/api/snippets", snippetRoutes);
app.get("/api/activity", protect, getActivity);
// Projects stay off until the feature is switched on.
if (process.env.ENABLE_PROJECTS === "true") {
  app.use("/api/projects", projectRoutes);
  app.use("/api/github", githubRoutes);
}

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Upload and body-parser errors are the client's fault; anything else is ours.
  const status = err.status || (err.name === "MulterError" ? 400 : 500);
  if (status >= 500) req.log.error({ err }, "Unhandled error");

  res.status(status).json({
    success: false,
    message: status >= 500 ? "Server error" : err.message,
  });
});

export default app;
