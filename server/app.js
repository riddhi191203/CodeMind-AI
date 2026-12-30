import express from "express";
import cors from "cors";
import helmet from "helmet";

import authRoutes from "./routes/authRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import editorRoutes from "./routes/editorRoutes.js";
import { apiLimiter } from "./middleware/rateLimiters.js";

const app = express();

// Behind Render's proxy: rate limit by the visitor's IP, not the proxy's.
app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(apiLimiter);
app.use(express.json({ limit: "200kb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/", (req, res) => {
  res.json({ message: "CodeMind AI Server Running" });
});

app.use("/api/auth", authRoutes);
app.use("/api/review", reviewRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/editor", editorRoutes);

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);

  // Upload and body-parser errors are the client's fault; anything else is ours.
  const status = err.status || (err.name === "MulterError" ? 400 : 500);
  if (status >= 500) console.error(err);

  res.status(status).json({
    success: false,
    message: status >= 500 ? "Server error" : err.message,
  });
});

export default app;
