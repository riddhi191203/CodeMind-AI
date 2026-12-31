import mongoose from "mongoose";

// One bug and each attempt at it.
const debugSessionSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    title: String,
    attempts: [mongoose.Schema.Types.Mixed],
  },
  { timestamps: true }
);

debugSessionSchema.index({ project: 1, updatedAt: -1 });

export default mongoose.model("DebugSession", debugSessionSchema);
