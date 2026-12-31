import express from "express";
import mongoose from "mongoose";
import { z } from "zod";

import protect from "../middleware/authMiddleware.js";
import validate from "../middleware/validate.js";
import Snippet from "../models/Snippet.js";

export const SNIPPET_LIMITS = { perUser: 50, title: 80, code: 20000 };

const text = (label, max) =>
  z.string({ error: `${label} is required` })
    .max(max, `${label} must be at most ${max} characters`)
    .refine((value) => value.trim(), `${label} is required`);

const snippetBody = z.object({
  title: text("Title", SNIPPET_LIMITS.title),
  language: z.enum(["javascript", "typescript", "python", "java", "cpp", "c", "go", "rust", "php"], { error: "Unsupported language" }),
  code: text("Code", SNIPPET_LIMITS.code),
});

// Only these are written: nothing else in the body can reach the record.
const fields = ({ title, language, code }) => ({ title: title.trim(), language, code });

const view = ({ _id, title, language, code, updatedAt }) => ({ id: _id, title, language, code, updatedAt });

const notFound = (res) => res.status(404).json({ success: false, message: "Snippet not found" });

// Someone else's snippet looks the same as a missing one.
const owned = (req) => ({ _id: req.params.id, user: req.user.id });

const router = express.Router();
router.use(protect);
router.param("id", (req, res, next, id) => (mongoose.isValidObjectId(id) ? next() : notFound(res)));

// Without the code, so the list stays small.
router.get("/", async (req, res) => {
  const snippets = await Snippet.find({ user: req.user.id }).sort({ updatedAt: -1 }).select("-code").lean();
  res.json({ success: true, snippets: snippets.map(view), limit: SNIPPET_LIMITS.perUser });
});

router.post("/", validate(snippetBody), async (req, res) => {
  if ((await Snippet.countDocuments({ user: req.user.id })) >= SNIPPET_LIMITS.perUser) {
    return res.status(409).json({ success: false, message: `You can keep ${SNIPPET_LIMITS.perUser} snippets. Delete one first.` });
  }
  const snippet = await Snippet.create({ ...fields(req.body), user: req.user.id });
  res.status(201).json({ success: true, snippet: view(snippet) });
});

router.get("/:id", async (req, res) => {
  const snippet = await Snippet.findOne(owned(req)).lean();
  if (!snippet) return notFound(res);
  res.json({ success: true, snippet: view(snippet) });
});

router.put("/:id", validate(snippetBody), async (req, res) => {
  const snippet = await Snippet.findOneAndUpdate(owned(req), fields(req.body), { returnDocument: "after" });
  if (!snippet) return notFound(res);
  res.json({ success: true, snippet: view(snippet) });
});

router.delete("/:id", async (req, res) => {
  const { deletedCount } = await Snippet.deleteOne(owned(req));
  if (!deletedCount) return notFound(res);
  res.json({ success: true });
});

export default router;
