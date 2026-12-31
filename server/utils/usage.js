// Daily limits, counted in the database so they survive restarts.
import Usage from "../models/Usage.js";

export const EVERYONE = "all";

// [per user, everyone together, environment variable names]
const DEFAULTS = {
  ai: [25, 200, "DAILY_AI_PER_USER", "DAILY_AI_TOTAL"],
  run: [10, 200, "DAILY_RUNS_PER_USER", "DAILY_RUNS_TOTAL"],
  upload: [10, 50, "DAILY_UPLOADS_PER_USER", "DAILY_UPLOADS_TOTAL"],
  // Keeps sign-up spam from using up the email service's daily allowance.
  "verify-email": [5, 150, "DAILY_VERIFY_EMAILS_PER_USER", "DAILY_VERIFY_EMAILS_TOTAL"],
};

const fromEnv = (name, fallback) => {
  const value = Number(process.env[name]);
  return process.env[name] && Number.isInteger(value) && value >= 0 ? value : fallback;
};

export const limitsFor = (kind) => {
  const [user, total, userVar, totalVar] = DEFAULTS[kind];
  return { user: fromEnv(userVar, user), total: fromEnv(totalVar, total) };
};

// Days run from midnight UTC.
export const today = () => new Date().toISOString().slice(0, 10);

// Adds one if the count is under the limit, in a single database step.
const take = async (scope, kind, limit) => {
  if (limit <= 0) return false;
  const key = { scope, kind, day: today() };

  try {
    await Usage.updateOne(
      { ...key, count: { $lt: limit } },
      { $inc: { count: 1 }, $setOnInsert: { expireAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) } },
      { upsert: true }
    );
    return true;
  } catch (error) {
    if (error.code !== 11000) throw error;
    // The row exists: either it is full, or another request had just created it.
    const retry = await Usage.updateOne({ ...key, count: { $lt: limit } }, { $inc: { count: 1 } });
    return retry.modifiedCount === 1;
  }
};

const giveBack = (scope, kind, day) =>
  Usage.updateOne({ scope, kind, day, count: { $gt: 0 } }, { $inc: { count: -1 } });

// Returns { ok: true, refund } or { ok: false, reason: "user" | "total" }.
export const consume = async (userId, kind) => {
  const limits = limitsFor(kind);
  const day = today();

  if (!(await take(userId, kind, limits.user))) return { ok: false, reason: "user", limit: limits.user };
  if (!(await take(EVERYONE, kind, limits.total))) {
    await giveBack(userId, kind, day);
    return { ok: false, reason: "total", limit: limits.total };
  }

  return {
    ok: true,
    refund: () => Promise.all([giveBack(userId, kind, day), giveBack(EVERYONE, kind, day)]),
  };
};

export const usageFor = async (userId) => {
  const rows = await Usage.find({ scope: userId, day: today() }).lean();
  return Object.fromEntries(
    ["ai", "run", "upload"].map((kind) => [
      kind,
      { used: rows.find((row) => row.kind === kind)?.count || 0, limit: limitsFor(kind).user },
    ])
  );
};
