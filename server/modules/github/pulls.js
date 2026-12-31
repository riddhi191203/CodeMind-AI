import mongoose from "mongoose";

import { reject } from "../../middleware/validate.js";
import { sendAiError } from "../../utils/aiError.js";
import Project from "../projects/Project.js";
import { openRepository, RepositoryError } from "./access.js";
import { github, GitHubError } from "./api.js";
import PullReview from "./PullReview.js";
import { budget, safeText, selectFiles, unreviewable, writeReview } from "./reviewer.js";

const fail = (res, status, message) => res.status(status).json({ success: false, message });
const canPublish = (level) => level === "admin" || level === "write";

// Loads the user's own project and its repository before any pull request route.
export const loadRepository = async (req, res, next) => {
  const { id } = req.params;
  const project = mongoose.isValidObjectId(id)
    ? await Project.findOne({ _id: id, user: req.user.id }).lean()
    : null;

  if (!project) return fail(res, 404, "Project not found");
  if (project.source !== "github") return reject(res, "This project was not imported from GitHub");

  try {
    req.repository = await openRepository(project);
  } catch (error) {
    if (error instanceof RepositoryError) return fail(res, 403, error.message);
    throw error;
  }
  req.project = project;
  next();
};

const PERMISSION = "GitHub refused. In the app's settings set Pull requests to \"Read and write\", then accept the new permission for your account.";

// The app may not have been given the pull request permission yet.
const pulls = async (req, path = "", options) => {
  const { repo, token } = req.repository;
  try {
    return await github(`/repos/${repo.full_name}/pulls${path}`, { token, ...options });
  } catch (error) {
    if (error instanceof GitHubError && !error.rateLimited && error.githubStatus === 403) {
      throw Object.assign(new Error(PERMISSION), { status: 403 });
    }
    throw error;
  }
};

const publicPull = (pull) => ({
  number: pull.number,
  title: pull.title,
  author: pull.user?.login,
  draft: pull.draft,
  headSha: pull.head.sha,
  updatedAt: pull.updated_at,
});

const publicReview = (review) =>
  review && {
    headSha: review.headSha,
    summary: review.summary,
    comments: review.comments,
    unplaced: review.unplaced,
    reviewed: review.reviewed,
    skipped: review.skipped,
    status: review.status,
    url: review.url,
    createdAt: review.updatedAt,
  };

const numberOf = (req) => {
  const number = Number(req.params.number);
  return Number.isInteger(number) && number > 0 ? number : null;
};

const pullAndFiles = async (req) => {
  const number = numberOf(req);
  if (!number) throw Object.assign(new Error("Pull request not found"), { status: 404 });

  const pull = await pulls(req, `/${number}`);
  const files = [];
  // Three pages is more than any review here can cover.
  for (let page = 1; page <= 3; page++) {
    const batch = await pulls(req, `/${number}/files?per_page=100&page=${page}`);
    files.push(...batch);
    if (batch.length < 100) break;
  }
  return { pull, files };
};

export const listPulls = async (req, res) => {
  const list = await pulls(req, "?state=open&sort=updated&direction=desc&per_page=30");
  res.json({ success: true, pulls: list.map(publicPull) });
};

export const getPull = async (req, res) => {
  const { pull, files } = await pullAndFiles(req);
  const review = await PullReview.findOne({ project: req.project._id, number: pull.number }).lean();

  res.json({
    success: true,
    pull: publicPull(pull),
    canPublish: canPublish(req.repository.level),
    budget: budget(),
    files: files.map((file) => ({
      path: file.filename,
      status: file.status,
      additions: file.additions,
      deletions: file.deletions,
      reason: unreviewable(file),
    })),
    review: publicReview(review),
  });
};

export const reviewPull = async (req, res) => {
  const { pull, files } = await pullAndFiles(req);
  const { included, skipped } = selectFiles(files, req.body.paths);
  if (!included.length) {
    return reject(res, "None of those changes can be reviewed: they are binary, generated or too large for one review.");
  }

  let draft;
  try {
    draft = await writeReview({ title: pull.title, included });
  } catch (error) {
    return sendAiError(req, res, error, "The review could not be written. Please try again.");
  }

  const review = await PullReview.findOneAndUpdate(
    { project: req.project._id, number: pull.number },
    {
      ...draft,
      headSha: pull.head.sha,
      reviewed: included.map((file) => file.path),
      skipped: skipped.slice(0, 100),
      status: "draft",
      $unset: { url: 1 },
    },
    { upsert: true, returnDocument: "after" }
  ).lean();

  res.json({ success: true, review: publicReview(review) });
};

const reviewBody = (review, summary) =>
  [
    safeText(summary ?? review.summary, 3000) || "Automated review.",
    `_Reviewed by CodeMind AI, posted by a person who checked it. Files looked at: ${review.reviewed.length}` +
      `${review.skipped.length ? `; not reviewed: ${review.skipped.length}` : ""}._`,
  ].join("\n\n");

// Posts what the user chose, as comments only: it never approves or blocks.
export const publishReview = async (req, res) => {
  if (!canPublish(req.repository.level)) return fail(res, 403, "Posting needs write access to the repository");

  const number = numberOf(req);
  if (!number) return fail(res, 404, "Pull request not found");
  const pull = await pulls(req, `/${number}`);

  // Claimed in one step, so a double click can't post twice.
  const review = await PullReview.findOneAndUpdate(
    { project: req.project._id, number, status: "draft" },
    { status: "publishing" }
  ).lean();
  if (!review) return fail(res, 409, "There is no unposted draft. Run the review again.");

  const release = () => PullReview.updateOne({ _id: review._id }, { status: "draft" });
  if (pull.head.sha !== review.headSha) {
    await release();
    return fail(res, 409, "The pull request has changed since this review. Run it again.");
  }

  const chosen = new Set(req.body.commentIds);
  const comments = review.comments
    .filter((comment) => chosen.has(comment.id))
    .map((comment) => ({
      path: comment.path,
      line: comment.line,
      side: "RIGHT",
      body: `**${comment.severity}** ${comment.title}\n\n${comment.body}`,
    }));

  let posted;
  try {
    posted = await pulls(req, `/${number}/reviews`, {
      method: "POST",
      body: { commit_id: review.headSha, event: "COMMENT", body: reviewBody(review, req.body.summary), comments },
    });
  } catch (error) {
    await release();
    if (error instanceof GitHubError && error.githubStatus === 422) {
      return fail(res, 502, "GitHub rejected the comments. Run the review again.");
    }
    throw error;
  }

  await PullReview.updateOne({ _id: review._id }, { status: "published", url: posted.html_url });
  res.json({ success: true, url: posted.html_url, comments: comments.length });
};
