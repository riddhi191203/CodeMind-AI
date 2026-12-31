import mongoose from "mongoose";

const projectFileSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    path: { type: String, required: true },
    language: String,
    size: Number,
    hash: String,
    content: String,

    // Filled in by indexing.
    indexVersion: { type: Number, default: 0 },
    symbols: [{ _id: false, name: String, kind: String, startLine: Number, endLine: Number }],
    specifiers: [String],
    imports: [String],
  },
  { timestamps: true }
);

projectFileSchema.index({ project: 1, path: 1 }, { unique: true });
projectFileSchema.index({ project: 1, imports: 1 });

export default mongoose.model("ProjectFile", projectFileSchema);
