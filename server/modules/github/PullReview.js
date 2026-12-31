import mongoose from "mongoose";

const note = { _id: false, id: String, path: String, line: Number, severity: String, title: String, body: String, context: String };

// The latest draft for one pull request. Nothing reaches GitHub until the user posts it.
const pullReviewSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    number: { type: Number, required: true },
    headSha: String,
    summary: String,
    comments: [note],
    unplaced: [note],
    reviewed: [String],
    skipped: [{ _id: false, path: String, reason: String }],
    status: { type: String, enum: ["draft", "publishing", "published"], default: "draft" },
    url: String,
  },
  { timestamps: true }
);

pullReviewSchema.index({ project: 1, number: 1 }, { unique: true });

export default mongoose.model("PullReview", pullReviewSchema);
