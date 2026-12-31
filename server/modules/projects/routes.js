import express from "express";
import mongoose from "mongoose";
import multer from "multer";
import { z } from "zod";

import protect from "../../middleware/authMiddleware.js";
import dailyLimit from "../../middleware/dailyLimit.js";
import requireVerified from "../../middleware/requireVerified.js";
import { aiLimiter, runLimiter, uploadLimiter } from "../../middleware/rateLimiters.js";
import validate, { reject } from "../../middleware/validate.js";
import * as assistant from "../ai/controller.js";
import * as debugging from "../debug/controller.js";
import * as docs from "../docs/controller.js";
import * as testing from "../tests/controller.js";
import * as runs from "../runs/controller.js";
import { getArchitecture } from "../architecture/controller.js";
import * as projects from "./controller.js";
import { LIMITS } from "./limits.js";
import Project from "./Project.js";

const name = z
  .string({ error: "Name is required" })
  .trim()
  .min(1, "Name is required")
  .max(80, "Name must be at most 80 characters");
const description = z
  .string({ error: "Description must be text" })
  .max(500, "Description must be at most 500 characters")
  .optional();

// The only way into a project. Someone else's looks the same as a missing one.
const loadProject = async (req, res, next) => {
  const { id } = req.params;
  const project = mongoose.isValidObjectId(id)
    ? await Project.findOne({ _id: id, user: req.user.id })
    : null;

  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  req.project = project;
  next();
};

const zip = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: LIMITS.zipBytes, files: 1, fields: 0 },
}).single("archive");

const acceptZip = (req, res, next) =>
  zip(req, res, (error) => {
    if (!error) return next();
    reject(
      res,
      error.code === "LIMIT_FILE_SIZE"
        ? `The ZIP must be at most ${LIMITS.zipBytes / 1024 / 1024} MB`
        : "Upload a single ZIP file"
    );
  });

const askBody = z.object({
  question: z
    .string({ error: "Ask a question" })
    .trim()
    .min(1, "Ask a question")
    .max(assistant.ASK_LIMITS.question, `Questions can be at most ${assistant.ASK_LIMITS.question} characters`),
  conversationId: z.string().optional(),
  focusPath: z.string().max(400).optional(),
});

const debugBody = z.object({
  error: z
    .string({ error: "Paste the error" })
    .trim()
    .min(1, "Paste the error")
    .max(debugging.DEBUG_LIMITS.error, `The text can be at most ${debugging.DEBUG_LIMITS.error} characters`),
  expected: z.string().max(debugging.DEBUG_LIMITS.expected).optional(),
  sessionId: z.string().optional(),
});

const router = express.Router();
router.use(protect);

router.get("/", projects.listProjects);
router.post("/", requireVerified, validate(z.object({ name, description })), projects.createProject);

router.get("/:id", loadProject, projects.getProject);
router.patch("/:id", loadProject, validate(z.object({ name: name.optional(), description })), projects.updateProject);
router.delete("/:id", loadProject, projects.deleteProject);
// Ownership and the rate limit are checked before the file is read into memory.
router.post("/:id/upload", requireVerified, loadProject, uploadLimiter, dailyLimit("upload"), acceptZip, projects.uploadArchive);
router.get("/:id/tree", loadProject, projects.getTree);
router.get("/:id/file", loadProject, projects.getFile);
router.get("/:id/architecture", loadProject, getArchitecture);
router.get("/:id/search", loadProject, assistant.search);
router.get("/:id/debug", loadProject, debugging.listSessions);
router.get("/:id/debug/:sessionId", loadProject, debugging.getSession);
router.delete("/:id/debug/:sessionId", loadProject, debugging.deleteSession);
router.post("/:id/debug", requireVerified, loadProject, aiLimiter, validate(debugBody), dailyLimit("ai"), debugging.debug);
router.get("/:id/conversations", loadProject, assistant.listConversations);
router.get("/:id/conversations/:conversationId", loadProject, assistant.getConversation);
router.delete("/:id/conversations/:conversationId", loadProject, assistant.deleteConversation);
router.post("/:id/ask", requireVerified, loadProject, aiLimiter, validate(askBody), dailyLimit("ai"), assistant.ask);

// Only the documents the AI writes need a verified address and count against the daily limit.
const forAi = (middleware) => (req, res, next) => (docs.KINDS[req.params.kind].ask ? middleware(req, res, next) : next());

router.get("/:id/docs", loadProject, docs.listDocuments);
router.get("/:id/docs/:kind", loadProject, docs.knownKind, docs.getDocument);
router.put(
  "/:id/docs/:kind",
  loadProject,
  docs.knownKind,
  validate(z.object({ content: z.string({ error: "Nothing to save" }).max(docs.DOC_LIMITS.content, "The document is too long") })),
  docs.saveDocument
);
router.post("/:id/docs/:kind", loadProject, docs.knownKind, aiLimiter, forAi(requireVerified), forAi(dailyLimit("ai")), docs.generateDocument);

router.get("/:id/tests", loadProject, testing.listTargets);
router.get("/:id/tests/file", loadProject, testing.getTarget);
router.post(
  "/:id/tests/fix",
  requireVerified,
  loadProject,
  aiLimiter,
  validate(z.object({ path: z.string({ error: "Choose a file" }).min(1).max(400) })),
  dailyLimit("ai"),
  testing.fixTest
);
router.post(
  "/:id/tests",
  requireVerified,
  loadProject,
  aiLimiter,
  validate(z.object({ path: z.string({ error: "Choose a file" }).min(1).max(400), functions: z.array(z.string().max(100)).max(30).optional() })),
  dailyLimit("ai"),
  testing.writeTests
);

const attemptIndex = z.number({ error: "Invalid request" }).int().min(0).max(debugging.DEBUG_LIMITS.attempts - 1);
router.post(
  "/:id/debug/:sessionId/test",
  requireVerified,
  loadProject,
  aiLimiter,
  validate(z.object({ attempt: attemptIndex })),
  dailyLimit("ai"),
  runs.writeBugTest
);

router.get("/:id/runs", loadProject, runs.listRuns);
router.get("/:id/runs/setup", loadProject, runs.needsRepository, runs.getSetup);
router.get("/:id/runs/:runId", loadProject, runs.needsRepository, runs.getRun);
router.post(
  "/:id/runs",
  requireVerified,
  loadProject,
  runs.needsRepository,
  runLimiter,
  validate(
    z.discriminatedUnion(
      "kind",
      [
        z.object({ kind: z.literal("tests"), path: z.string().min(1).max(400) }),
        z.object({ kind: z.literal("fix"), sessionId: z.string().max(40), attempt: attemptIndex }),
      ],
      { error: "Invalid request" }
    )
  ),
  runs.startRun
);

export default router;
