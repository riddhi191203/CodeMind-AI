import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    source: { type: String, enum: ["zip", "github"], default: "zip" },
    // Set for repositories imported from GitHub.
    github: {
      type: { _id: false, installationId: Number, repoId: Number, fullName: String, branch: String, lastSha: String },
      default: undefined,
    },

    indexStatus: {
      type: String,
      enum: ["empty", "queued", "processing", "ready", "failed"],
      default: "empty",
    },
    progress: { type: Number, default: 0 },
    error: String,

    fileCount: { type: Number, default: 0 },
    totalBytes: { type: Number, default: 0 },
    // What the last upload changed and what it left out.
    lastImport: mongoose.Schema.Types.Mixed,
    indexedAt: Date,
  },
  { timestamps: true }
);

projectSchema.index({ user: 1, updatedAt: -1 });
projectSchema.index({ "github.repoId": 1 }, { sparse: true });

export default mongoose.model("Project", projectSchema);
