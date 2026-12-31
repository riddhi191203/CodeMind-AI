import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import { reject } from "../../middleware/validate.js";
import { publicProject, storageFull } from "../projects/controller.js";
import { LIMITS } from "../projects/limits.js";
import Project from "../projects/Project.js";
import { canAccess } from "./access.js";
import { github, installationToken, isRepoName, userTokenFor } from "./api.js";
import { githubConfig, githubConfigured } from "./config.js";
import GithubConnection from "./GithubConnection.js";
import { queueSync } from "./sync.js";

const PAGE = 30;

// Not the session secret, so a state value can never be used to sign in.
const stateSecret = () => `${process.env.JWT_SECRET}:github-state`;

const connectionOf = (req) => GithubConnection.findOne({ user: req.user.id }).lean();

export const status = async (req, res) => {
  if (!githubConfigured()) return res.json({ success: true, available: false });

  const connection = await connectionOf(req);
  res.json({
    success: true,
    available: true,
    connection: connection && {
      login: connection.login,
      installations: connection.installations.map(({ installationId, accountLogin }) => ({ installationId, accountLogin })),
    },
  });
};

export const connectUrls = (req, res) => {
  const { webUrl, clientId, slug } = githubConfig();
  const state = encodeURIComponent(jwt.sign({ githubFor: req.user.id }, stateSecret(), { expiresIn: "10m" }));

  res.json({
    success: true,
    authorizeUrl: `${webUrl}/login/oauth/authorize?client_id=${encodeURIComponent(clientId)}&state=${state}`,
    installUrl: `${webUrl}/apps/${encodeURIComponent(slug)}/installations/new?state=${state}`,
  });
};

// Finishes "Connect GitHub". The browser that started it must be the one that
// finishes it, or someone could be tricked into linking their GitHub account to
// another person's CodeMind account.
export const connect = async (req, res) => {
  const { code, state } = req.body;

  let startedBy;
  try {
    startedBy = jwt.verify(state, stateSecret(), { algorithms: ["HS256"] }).githubFor;
  } catch {
    startedBy = null;
  }
  if (startedBy !== req.user.id) return reject(res, "That GitHub link has expired. Start again from your Projects page.");

  const token = await userTokenFor(code);
  if (!token) return reject(res, "GitHub did not accept the sign-in. Please try again.");

  // Ids from the address bar can be faked, so GitHub is asked instead.
  const [person, { installations }] = await Promise.all([
    github("/user", { token }),
    github("/user/installations?per_page=100", { token }),
  ]);

  await GithubConnection.findOneAndUpdate(
    { user: req.user.id },
    {
      githubId: person.id,
      login: person.login,
      installations: installations.map((item) => ({
        installationId: item.id,
        accountId: item.account.id,
        accountLogin: item.account.login,
        accountType: item.account.type,
      })),
    },
    { upsert: true }
  );

  res.json({ success: true, login: person.login, installations: installations.length });
};

export const disconnect = async (req, res) => {
  await GithubConnection.deleteOne({ user: req.user.id });
  res.json({ success: true });
};

const installationFor = (connection, id) => connection?.installations.find((item) => item.installationId === Number(id));

export const listRepositories = async (req, res) => {
  const connection = await connectionOf(req);
  const installation = installationFor(connection, req.query.installationId);
  if (!installation) return res.status(404).json({ success: false, message: "Installation not found" });

  const page = Math.min(Math.max(Math.trunc(Number(req.query.page)) || 1, 1), 100);
  const token = await installationToken(installation.installationId);
  const reply = await github(`/installation/repositories?per_page=${PAGE}&page=${page}`, { token });
  const allowed = await Promise.all(reply.repositories.map((repo) => canAccess(token, connection, installation, repo.full_name)));

  res.json({
    success: true,
    repositories: reply.repositories
      .filter((repo, index) => allowed[index])
      .map((repo) => ({ id: repo.id, fullName: repo.full_name, private: repo.private })),
    hasMore: page * PAGE < reply.total_count,
  });
};

export const importRepository = async (req, res) => {
  const { installationId, fullName } = req.body;
  if (!isRepoName(fullName)) return reject(res, "Choose a repository");

  const connection = await connectionOf(req);
  const installation = installationFor(connection, installationId);
  if (!installation) return res.status(404).json({ success: false, message: "Installation not found" });

  if ((await Project.countDocuments({ user: req.user.id })) >= LIMITS.projectsPerUser) {
    return reject(res, `You can have ${LIMITS.projectsPerUser} projects. Delete one to add another.`);
  }
  if (await storageFull()) {
    return res.status(507).json({ success: false, message: "Project storage is full. Imports are paused for now." });
  }

  const token = await installationToken(installation.installationId);
  const repo = await github(`/repos/${fullName}`, { token });
  if (!(await canAccess(token, connection, installation, repo.full_name))) {
    return res.status(404).json({ success: false, message: "Repository not found" });
  }
  if (await Project.exists({ user: req.user.id, "github.repoId": repo.id })) {
    return res.status(409).json({ success: false, message: "You already have a project for this repository" });
  }

  const project = await Project.create({
    user: req.user.id,
    name: repo.name.slice(0, 80),
    source: "github",
    github: {
      installationId: installation.installationId,
      repoId: repo.id,
      fullName: repo.full_name,
      branch: repo.default_branch,
    },
  });
  await queueSync(project._id);

  res.status(202).json({ success: true, project: publicProject(project) });
};

export const syncNow = async (req, res) => {
  const { id } = req.params;
  const project = mongoose.isValidObjectId(id)
    ? await Project.findOne({ _id: id, user: req.user.id }).select("source indexStatus").lean()
    : null;

  if (!project) return res.status(404).json({ success: false, message: "Project not found" });
  if (project.source !== "github") return reject(res, "This project was not imported from GitHub");
  if (["queued", "processing"].includes(project.indexStatus)) {
    return res.status(409).json({ success: false, message: "This project is already syncing" });
  }

  await queueSync(project._id);
  res.status(202).json({ success: true });
};
