import mongoose from "mongoose";

const projectSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true },
    description: { type: String, default: "" },
    source: { type: String, enum: ["zip", "github"], default: "zip" },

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

export default mongoose.model("Project", projectSchema);
