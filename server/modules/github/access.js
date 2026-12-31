import { github, GitHubError } from "./api.js";

// An installation can cover repositories that one member of an organization
// may not see, so each repository is checked against the connected person.
export const canAccess = async (token, connection, installation, fullName) => {
  if (installation.accountType === "User" && installation.accountId === connection.githubId) return true;

  try {
    const reply = await github(`/repos/${fullName}/collaborators/${encodeURIComponent(connection.login)}/permission`, { token });
    // The id guards against a user name that now belongs to someone else.
    return reply.user?.id === connection.githubId && reply.permission !== "none";
  } catch (error) {
    if (error instanceof GitHubError && error.githubStatus === 404) return false;
    throw error;
  }
};
