import mongoose from "mongoose";

// Who a CodeMind user is on GitHub, and which installations they may use.
// No GitHub token is stored.
const connectionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    githubId: { type: Number, required: true },
    login: { type: String, required: true },
    installations: [{ _id: false, installationId: Number, accountId: Number, accountLogin: String, accountType: String }],
  },
  { timestamps: true }
);

connectionSchema.index({ "installations.installationId": 1 });

export default mongoose.model("GithubConnection", connectionSchema);
