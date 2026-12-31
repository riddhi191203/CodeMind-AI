import mongoose from "mongoose";

const snippetSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    language: { type: String, required: true },
    code: { type: String, required: true },
  },
  { timestamps: true }
);

snippetSchema.index({ user: 1, updatedAt: -1 });

export default mongoose.model("Snippet", snippetSchema);
