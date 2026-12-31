import mongoose from "mongoose";

// How often something was used on one day, by one user or by everyone ("all").
const usageSchema = new mongoose.Schema({
  scope: { type: String, required: true },
  day: { type: String, required: true },
  kind: { type: String, required: true },
  count: { type: Number, default: 0 },
  expireAt: { type: Date, expires: 0 },
});

// The limit depends on this index: see utils/usage.js.
usageSchema.index({ scope: 1, day: 1, kind: 1 }, { unique: true });

export default mongoose.model("Usage", usageSchema);
