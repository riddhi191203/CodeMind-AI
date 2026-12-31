import mongoose from "mongoose";

const chunkSchema = new mongoose.Schema({
  project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
  path: { type: String, required: true },
  startLine: Number,
  endLine: Number,
  symbol: String,
  text: String,
  terms: [String],
});

chunkSchema.index({ project: 1, path: 1 });
chunkSchema.index({ project: 1, terms: 1 });

export default mongoose.model("CodeChunk", chunkSchema);
