// Receives GitHub's messages. Nothing in a message is believed until its
// signature has been checked against the raw body.
import crypto from "node:crypto";

import Project from "../projects/Project.js";
import { githubConfig, githubConfigured } from "./config.js";
import GithubConnection from "./GithubConnection.js";
import { queueSync } from "./sync.js";
import WebhookDelivery from "./WebhookDelivery.js";

export const validSignature = (body, header, secret) => {
  const expected = Buffer.from(`sha256=${crypto.createHmac("sha256", secret).update(body).digest("hex")}`);
  const given = Buffer.from(String(header || ""));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

const act = async (event, payload) => {
  const installationId = payload.installation?.id;

  if (event === "push") {
    const projects = await Project.find({
      "github.installationId": installationId,
      "github.repoId": payload.repository?.id,
    }).select("github").lean();
    const changed = projects.filter((project) => payload.ref === `refs/heads/${project.github.branch}` && !payload.deleted);
    for (const project of changed) await queueSync(project._id);
    return changed.length;
  }

  // The app was removed or paused: stop using that installation.
  if (event === "installation" && ["deleted", "suspend"].includes(payload.action) && installationId) {
    await GithubConnection.updateMany({}, { $pull: { installations: { installationId } } });
  }
  return 0;
};

export const handleWebhook = async (req, res) => {
  if (!githubConfigured()) return res.status(404).json({ success: false, message: "Not found" });

  if (!Buffer.isBuffer(req.body) || !validSignature(req.body, req.get("x-hub-signature-256"), githubConfig().webhookSecret)) {
    return res.status(401).json({ success: false, message: "Invalid signature" });
  }

  let payload;
  try {
    payload = JSON.parse(req.body.toString("utf8"));
  } catch {
    return res.status(400).json({ success: false, message: "The webhook content type must be JSON" });
  }

  const deliveryId = req.get("x-github-delivery");
  if (!deliveryId) return res.status(400).json({ success: false, message: "Missing delivery id" });

  try {
    await WebhookDelivery.create({ deliveryId });
  } catch (error) {
    if (error.code === 11000) return res.json({ success: true, duplicate: true });
    throw error;
  }

  try {
    const queued = await act(req.get("x-github-event"), payload);
    res.status(202).json({ success: true, queued });
  } catch (error) {
    // Forget the delivery, so sending it again works.
    await WebhookDelivery.deleteOne({ deliveryId });
    throw error;
  }
};
