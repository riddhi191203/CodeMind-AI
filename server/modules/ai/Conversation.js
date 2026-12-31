import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    title: String,
    // Kept inside the conversation: there are at most 100, each of limited size.
    messages: [
      {
        _id: false,
        role: { type: String, enum: ["user", "ai"] },
        content: String,
        citations: [{ _id: false, id: String, path: String, startLine: Number, endLine: Number }],
        unverified: [String],
        missingFiles: [String],
      },
    ],
  },
  { timestamps: true }
);

conversationSchema.index({ project: 1, updatedAt: -1 });

export default mongoose.model("Conversation", conversationSchema);
