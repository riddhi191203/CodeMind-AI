import crypto from "crypto";

import Review from "../models/Review.js";
import {
  generateAIReport,
  MAX_CODE_CHARS,
  MODES,
  stripReportJson,
  SUPPORTED_LANGUAGES,
  translateSource,
} from "../services/aiService.js";
import { sendAiError } from "../utils/aiError.js";
import { escapeRegex, summarizeReviews } from "../utils/stats.js";
import { reject } from "../middleware/validate.js";
import { historyQuery } from "../validators/schemas.js";

const getUploadedCode = (req) => req.file?.buffer?.toString("utf-8");

const normalizeLanguage = (language = "javascript") => {
  const normalized = language.toLowerCase().replace("c++", "cpp");
  return SUPPORTED_LANGUAGES.includes(normalized) ? normalized : "javascript";
};

const createReport = async (req, res, mode) => {
  try {
    // The editor content wins: the user may have edited the file after uploading it.
    const code = req.body.code || getUploadedCode(req) || "";
    const language = normalizeLanguage(req.body.language);

    if (!code.trim()) return reject(res, "Code is required");
    if (code.length > MAX_CODE_CHARS) {
      return reject(res, `Code must be at most ${MAX_CODE_CHARS} characters. Analyze a smaller part.`);
    }

    const problemStatement =
      req.body.problemStatement || req.body.prompt || "";

    let generated;
    try {
      generated = await generateAIReport({
        mode,
        code,
        language,
        problemStatement,
        errorMessage: req.body.errorMessage,
        stackTrace: req.body.stackTrace,
        options: req.body.options || {},
      });
    } catch (error) {
      return sendAiError(req, res, error, "The AI service could not process this request. Please try again.");
    }

    const { content, report } = generated;

    const savedReview = await Review.create({
      user: req.user.id,
      title: `${mode} - ${language}`,
      language,
      mode,
      problemStatement,
      errorMessage: req.body.errorMessage,
      stackTrace: req.body.stackTrace,
      code,
      review: content,
      report,
    });

    res.status(200).json({
      success: true,
      message: "AI report generated successfully",
      review: content,
      report,
      reviewId: savedReview._id,
      data: savedReview,
    });
  } catch (error) {
    req.log.error({ err: error }, "Could not save the report");
    res.status(500).json({ success: false, message: "Server error" });
  }
};

export const reviewCode = (req, res) =>
  createReport(req, res, MODES.includes(req.body.mode) ? req.body.mode : "review");

export const solveError = (req, res) => createReport(req, res, "error");

export const refactorCode = (req, res) => createReport(req, res, "refactor");

export const analyzeComplexity = (req, res) =>
  createReport(req, res, "complexity");

export const formatCode = (req, res) => createReport(req, res, "format");

export const translateCode = async (req, res) => {
  const { code, language, targetLanguage } = req.body;
  const supported = (value) => SUPPORTED_LANGUAGES.includes(value);

  if (typeof code !== "string" || !code.trim()) return reject(res, "Code is required");
  if (!supported(language) || !supported(targetLanguage)) return reject(res, "Unsupported language");
  if (language === targetLanguage) return reject(res, "Choose two different languages");
  // Truncating would silently drop part of the program.
  if (code.length > MAX_CODE_CHARS) {
    return reject(res, `Code must be at most ${MAX_CODE_CHARS} characters to translate`);
  }

  try {
    const result = await translateSource({ code, from: language, to: targetLanguage });
    const notes = result.notes ? `\n\n# Notes\n\n${result.notes}` : "";

    const saved = await Review.create({
      user: req.user.id,
      title: `translate - ${language} to ${targetLanguage}`,
      mode: "translate",
      language,
      targetLanguage,
      problemStatement: `Translate ${language} to ${targetLanguage}`,
      code,
      review: `# Translated Code\n\n\`\`\`${targetLanguage}\n${result.code}\n\`\`\`${notes}`,
      report: { refactoredCode: result.code },
    });

    res.json({ success: true, translatedCode: result.code, notes: result.notes, reviewId: saved._id });
  } catch (error) {
    sendAiError(req, res, error, "Translation failed. Please try again.");
  }
};

const withoutReportJson = (review) => {
  review.review = stripReportJson(review.review);
  return review;
};

export const getSupportedLanguages = (req, res) => {
  res.status(200).json({
    success: true,
    languages: SUPPORTED_LANGUAGES,
  });
};

export const getReviewHistory = async (req, res) => {
  const query = historyQuery.safeParse(req.query);
  if (!query.success) return reject(res, query.error.issues[0].message);

  try {
    const { search, language, mode, limit, cursor } = query.data;
    const filter = { user: req.user.id };
    const conditions = [];

    if (language) filter.language = normalizeLanguage(language);
    // Reports saved by older versions used "fix".
    if (mode) filter.mode = mode === "bugfix" ? { $in: ["bugfix", "fix"] } : mode;
    if (search) {
      const pattern = new RegExp(escapeRegex(search.slice(0, 100)), "i");
      conditions.push({
        $or: ["language", "mode", "problemStatement", "code", "review"].map((field) => ({
          [field]: pattern,
        })),
      });
    }
    if (cursor) {
      conditions.push({
        $or: [
          { createdAt: { $lt: cursor.createdAt } },
          { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
        ],
      });
    }
    if (conditions.length) filter.$and = conditions;

    let find = Review.find(filter).sort({ createdAt: -1, _id: -1 });
    // One extra row shows whether there is another page. No limit returns everything.
    if (limit) find = find.limit(limit + 1);

    const rows = await find;
    const reviews = (limit ? rows.slice(0, limit) : rows).map(withoutReportJson);
    const last = reviews.at(-1);

    res.status(200).json({
      success: true,
      count: reviews.length,
      reviews,
      nextCursor:
        limit && rows.length > limit ? `${last.createdAt.toISOString()}_${last._id}` : null,
    });
  } catch (error) {
    req.log.error({ err: error }, "Could not load history");
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const getReviewById = async (req, res) => {
  try {
    const review = await Review.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    res.status(200).json({
      success: true,
      review: withoutReportJson(review),
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const deleteReview = async (req, res) => {
  try {
    const review = await Review.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    res.status(200).json({
      success: true,
      message: "Report deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const downloadReview = async (req, res) => {
  try {
    const review = await Review.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!review) {
      return res.status(404).json({
        success: false,
        message: "Report not found",
      });
    }

    const file = `# CodeMind Report\n\nLanguage: ${review.language}\nMode: ${review.mode}\nCreated: ${review.createdAt.toISOString()}\n\n## Problem\n${review.problemStatement || "Not provided"}\n\n## Source Code\n\`\`\`${review.language}\n${review.code}\n\`\`\`\n\n## AI Report\n${stripReportJson(review.review)}\n`;

    res.setHeader("Content-Type", "text/markdown");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="codemind-report-${review._id}.md"`
    );
    res.send(file);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const compareReviews = async (req, res) => {
  try {
    const { baseId, targetId } = req.body;

    const reviews = await Review.find({
      _id: { $in: [baseId, targetId] },
      user: req.user.id,
    });

    if (reviews.length !== 2) {
      return res.status(404).json({
        success: false,
        message: "Both reports are required for comparison",
      });
    }

    const [base, target] = [baseId, targetId].map((id) =>
      reviews.find((review) => review._id.toString() === id)
    );

    res.status(200).json({
      success: true,
      comparison: {
        base: {
          id: base._id,
          language: base.language,
          mode: base.mode,
          qualityScore: base.report?.qualityScore ?? null,
          createdAt: base.createdAt,
        },
        target: {
          id: target._id,
          language: target.language,
          mode: target.mode,
          qualityScore: target.report?.qualityScore ?? null,
          createdAt: target.createdAt,
        },
        scoreDelta:
          (target.report?.qualityScore || 0) - (base.report?.qualityScore || 0),
        codeChanged: base.code !== target.code,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
};

export const getReviewStats = async (req, res) => {
  const reviews = await Review.find({ user: req.user.id })
    .select("title language mode createdAt report.qualityScore report.securityRisks")
    .sort({ createdAt: -1 })
    .lean();

  res.json({ success: true, stats: summarizeReviews(reviews) });
};

export const shareReview = async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user.id });

  if (!review) {
    return res.status(404).json({ success: false, message: "Report not found" });
  }

  if (!review.shareId) {
    review.shareId = crypto.randomBytes(16).toString("hex");
    await review.save();
  }

  res.json({ success: true, shareId: review.shareId });
};

export const unshareReview = async (req, res) => {
  const review = await Review.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { $unset: { shareId: 1 } }
  );

  if (!review) {
    return res.status(404).json({ success: false, message: "Report not found" });
  }

  res.json({ success: true });
};

// Public: exposes only the report itself, never the owner or their error logs.
export const getSharedReview = async (req, res) => {
  const review = await Review.findOne({ shareId: String(req.params.shareId) })
    .select("-_id language targetLanguage mode code review report createdAt")
    .lean();

  if (!review) {
    return res.status(404).json({ success: false, message: "This link is no longer available" });
  }

  res.json({ success: true, review: withoutReportJson(review) });
};
