// The background job that brings a project up to date with its repository.
import Job from "../jobs/Job.js";
import { kickWorker, registerJob } from "../jobs/queue.js";
import { importArchive } from "../projects/ingest.js";
import { LIMITS } from "../projects/limits.js";
import Project from "../projects/Project.js";
import { ArchiveError } from "../projects/zip.js";
import { canAccess } from "./access.js";
import { downloadZipball, github, GitHubError, installationToken } from "./api.js";
import GithubConnection from "./GithubConnection.js";

export const SYNC = "sync-github";

// A problem retrying will not fix; the message is shown to the user.
class SyncError extends Error {
  permanent = true;
}

const NO_ACCESS = "GitHub no longer allows access to this repository. Check the app's repository access, then connect again.";

// One waiting job is enough: it fetches whatever is newest when it runs.
export const queueSync = async (projectId) => {
  if (!(await Job.exists({ project: projectId, type: SYNC, status: "queued" }))) {
    await Job.create({ type: SYNC, project: projectId });
    await Project.updateOne(
      { _id: projectId, indexStatus: { $ne: "processing" } },
      { indexStatus: "queued", progress: 0, $unset: { error: 1 } }
    );
  }
  kickWorker();
};

const sync = async (project, heartbeat) => {
  const { installationId, repoId, fullName, branch, lastSha } = project.github;

  const connection = await GithubConnection.findOne({ user: project.user }).lean();
  const installation = connection?.installations.find((item) => item.installationId === installationId);
  if (!installation) throw new SyncError("Connect GitHub again to keep this project up to date.");

  const token = await installationToken(installationId);
  const repo = await github(`/repos/${fullName}`, { token });
  if (repo.id !== repoId || !(await canAccess(token, connection, installation, repo.full_name))) {
    throw new SyncError(NO_ACCESS);
  }

  const { sha } = await github(`/repos/${repo.full_name}/commits/${encodeURIComponent(branch)}`, { token });
  if (sha === lastSha && project.indexedAt) {
    return Project.updateOne({ _id: project._id }, { indexStatus: "ready", progress: 100 });
  }

  const archive = await downloadZipball(repo.full_name, sha, token, LIMITS.zipBytes);
  if (!archive) throw new SyncError(`The repository is larger than ${LIMITS.zipBytes / 1024 / 1024} MB as a ZIP.`);

  // Only files whose contents differ are written and indexed again.
  await importArchive(project._id, archive, heartbeat);
  await Project.updateOne({ _id: project._id }, { "github.lastSha": sha, "github.fullName": repo.full_name });
};

const run = async (job, heartbeat) => {
  const project = await Project.findById(job.project).lean();
  if (!project?.github) return;
  await Project.updateOne({ _id: project._id }, { indexStatus: "processing", progress: 0, $unset: { error: 1 } });

  try {
    await sync(project, heartbeat);
  } catch (error) {
    if (error instanceof ArchiveError) error.permanent = true;
    else if (error instanceof GitHubError && !error.rateLimited && [401, 403, 404, 422].includes(error.githubStatus)) {
      throw new SyncError(NO_ACCESS);
    }
    throw error;
  }
};

// Files from an earlier sync are left as they were.
const fail = (job, error) =>
  Project.updateOne(
    { _id: job.project },
    {
      indexStatus: "failed",
      error:
        error instanceof SyncError || error instanceof ArchiveError
          ? error.message.replace("in the ZIP", "in the repository")
          : "The repository could not be synced. Please try again.",
    }
  );

registerJob(SYNC, { run, fail });
