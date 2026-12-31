import mongoose from "mongoose";

// The latest tests written for one source file.
const testDraftSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    path: { type: String, required: true },
    testPath: String,
    framework: String,
    functions: [String],
    code: String,
    notes: String,
    checks: [{ _id: false, ok: Boolean, text: String }],
    sourceHash: String,
  },
  { timestamps: true }
);

testDraftSchema.index({ project: 1, path: 1 }, { unique: true });

export default mongoose.model("TestDraft", testDraftSchema);
