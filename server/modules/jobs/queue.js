// A small job queue kept in MongoDB, so queued work survives restarts and needs
// no extra service. It runs inside the web process, one job at a time.
import logger from "../../utils/logger.js";
import Job from "./Job.js";

const LOCK_MS = 2 * 60 * 1000;
const MAX_ATTEMPTS = 3;
const handlers = new Map();

// `run` does the work; `fail` records a failure that will not be retried.
export const registerJob = (type, handler) => handlers.set(type, handler);

const claim = () =>
  Job.findOneAndUpdate(
    {
      $or: [{ status: "queued" }, { status: "running", lockedUntil: { $lt: new Date() } }],
    },
    {
      $set: { status: "running", lockedUntil: new Date(Date.now() + LOCK_MS) },
      $inc: { attempts: 1 },
    },
    { sort: { createdAt: 1 }, returnDocument: "after" }
  );

const finish = (job, status, error) =>
  Job.updateOne({ _id: job._id }, { status, error, finishedAt: new Date() });

// Runs one job if any is waiting. Returns whether there was one.
export const runNextJob = async () => {
  const job = await claim();
  if (!job) return false;

  const handler = handlers.get(job.type);
  const heartbeat = () =>
    Job.updateOne({ _id: job._id }, { lockedUntil: new Date(Date.now() + LOCK_MS) });

  try {
    if (!handler) throw new Error(`No handler for job type ${job.type}`);
    // It keeps dying mid-way (for instance out of memory): stop trying.
    if (job.attempts > MAX_ATTEMPTS) throw Object.assign(new Error("Too many attempts"), { permanent: true });

    await handler.run(job, heartbeat);
    await finish(job, "done");
  } catch (error) {
    logger.error({ err: error, job: job.id, type: job.type }, "Job failed");

    if (!error.permanent && job.attempts < MAX_ATTEMPTS) {
      await Job.updateOne({ _id: job._id }, { status: "queued", error: error.message });
    } else {
      await finish(job, "failed", error.message);
      await handler?.fail?.(job, error);
    }
  }
  return true;
};

let draining = false;
const drain = async () => {
  if (draining) return;
  draining = true;
  try {
    while (await runNextJob());
  } catch (error) {
    logger.error({ err: error }, "Job queue error");
  } finally {
    draining = false;
  }
};

let started = false;
export const startWorker = () => {
  started = true;
  setInterval(drain, 5000).unref();
  drain();
};

// Starts a new job at once instead of at the next poll.
export const kickWorker = () => {
  if (started) setImmediate(drain);
};
