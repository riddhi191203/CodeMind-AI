import mongoose from "mongoose";

const documentSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    kind: { type: String, required: true },
    content: String,
    unconfirmed: [String],
    // Each file's fingerprint when this was written, to tell what has changed since.
    snapshot: [{ _id: false, path: String, hash: String }],
    edited: { type: Boolean, default: false },
    generatedAt: Date,
  },
  { timestamps: true }
);

documentSchema.index({ project: 1, kind: 1 }, { unique: true });

export default mongoose.model("Document", documentSchema);
