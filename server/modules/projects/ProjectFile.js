import mongoose from "mongoose";

const projectFileSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    path: { type: String, required: true },
    language: String,
    size: Number,
    hash: String,
    content: String,
  },
  { timestamps: true }
);

projectFileSchema.index({ project: 1, path: 1 }, { unique: true });

export default mongoose.model("ProjectFile", projectFileSchema);
