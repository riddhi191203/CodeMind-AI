import mongoose from "mongoose";

// One run of a test on the user's GitHub Actions.
const testRunSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    kind: { type: String, enum: ["tests", "fix"], required: true },
    testPath: String,
    // Set when the run checks a suggested fix.
    sessionId: mongoose.Schema.Types.ObjectId,
    attempt: Number,
    // Names the run on GitHub, so it can be found again.
    marker: String,
    sha: String,
    status: { type: String, enum: ["waiting", "running", "done"], default: "waiting" },
    outcome: String,
    message: String,
    output: String,
    url: String,
  },
  { timestamps: true }
);

testRunSchema.index({ project: 1, createdAt: -1 });

export default mongoose.model("TestRun", testRunSchema);
