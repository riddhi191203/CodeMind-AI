import { github, GitHubError, installationToken } from "./api.js";
import GithubConnection from "./GithubConnection.js";

// An installation can cover repositories that one member of an organization
// may not see, so each repository is checked against the connected person.
// Returns "admin", "write", "read" or null.
export const accessLevel = async (token, connection, installation, fullName) => {
  if (installation.accountType === "User" && installation.accountId === connection.githubId) return "admin";

  try {
    const reply = await github(`/repos/${fullName}/collaborators/${encodeURIComponent(connection.login)}/permission`, { token });
    // The id guards against a user name that now belongs to someone else.
    if (reply.user?.id !== connection.githubId || reply.permission === "none") return null;
    return reply.permission;
  } catch (error) {
    if (error instanceof GitHubError && error.githubStatus === 404) return null;
    throw error;
  }
};

export const canAccess = async (...args) => Boolean(await accessLevel(...args));

// A problem retrying will not fix; the message is shown to the user.
export class RepositoryError extends Error {
  permanent = true;
}

export const NO_ACCESS = "GitHub no longer allows access to this repository. Check the app's repository access, then connect again.";

// Everything needed to work with a project's repository, checked afresh.
export const openRepository = async (project) => {
  const { installationId, repoId, fullName } = project.github;
  const connection = await GithubConnection.findOne({ user: project.user }).lean();
  const installation = connection?.installations.find((item) => item.installationId === installationId);
  if (!installation) throw new RepositoryError("Connect GitHub again to keep using this repository.");

  const token = await installationToken(installationId);
  const repo = await github(`/repos/${fullName}`, { token });
  const level = repo.id === repoId ? await accessLevel(token, connection, installation, repo.full_name) : null;
  if (!level) throw new RepositoryError(NO_ACCESS);

  return { token, repo, level };
};
