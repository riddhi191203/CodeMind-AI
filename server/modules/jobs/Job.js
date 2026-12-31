import mongoose from "mongoose";

const jobSchema = new mongoose.Schema(
  {
    type: { type: String, required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    status: { type: String, enum: ["queued", "running", "done", "failed"], default: "queued" },
    attempts: { type: Number, default: 0 },
    // A running job whose lock has expired belonged to a server that stopped.
    lockedUntil: Date,
    payload: mongoose.Schema.Types.Mixed,
    error: String,
    // Finished jobs are removed by the database after a day.
    finishedAt: { type: Date, expires: 24 * 60 * 60 },
  },
  { timestamps: true }
);

jobSchema.index({ status: 1, lockedUntil: 1 });

export default mongoose.model("Job", jobSchema);
