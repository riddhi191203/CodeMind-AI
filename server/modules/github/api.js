// The few GitHub calls the app makes.
import jwt from "jsonwebtoken";

import { githubConfig } from "./config.js";

export class GitHubError extends Error {
  constructor(status, rateLimited = false) {
    super(`GitHub replied ${status}`);
    this.githubStatus = status;
    this.rateLimited = rateLimited;
  }
}

const send = async (url, { token, method = "GET", body, timeout = 20000 } = {}) => {
  const response = await fetch(url, {
    method,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "CodeMind-AI",
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(body && { "Content-Type": "application/json" }),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });

  if (!response.ok) {
    await response.body?.cancel();
    const limited = response.status === 429 || response.headers.get("x-ratelimit-remaining") === "0";
    throw new GitHubError(response.status, limited);
  }
  return response;
};

export const github = async (path, options) => (await send(githubConfig().apiUrl + path, options)).json();

// Short-lived access to the repositories one installation was given.
export const installationToken = async (installationId) => {
  const { appId, privateKey } = githubConfig();
  const now = Math.floor(Date.now() / 1000);
  // Backdated a little in case the clocks differ.
  const appToken = jwt.sign({ iat: now - 60, exp: now + 540, iss: appId }, privateKey, { algorithm: "RS256" });

  const reply = await github(`/app/installations/${installationId}/access_tokens`, { token: appToken, method: "POST" });
  return reply.token;
};

export const userTokenFor = async (code) => {
  const { webUrl, clientId, clientSecret } = githubConfig();
  const response = await send(`${webUrl}/login/oauth/access_token`, {
    method: "POST",
    body: { client_id: clientId, client_secret: clientSecret, code },
  });
  const reply = await response.json();
  // A used or expired code still gets a 200, without a token.
  return reply.access_token || null;
};

// The repository as a ZIP, given up on as soon as it passes the size limit.
export const downloadZipball = async (fullName, ref, token, maxBytes) => {
  const response = await send(`${githubConfig().apiUrl}/repos/${fullName}/zipball/${ref}`, { token, timeout: 120000 });
  const chunks = [];
  let size = 0;

  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

export const startWorkflow = async (fullName, file, token, body) => {
  const response = await send(`${githubConfig().apiUrl}/repos/${fullName}/actions/workflows/${file}/dispatches`, { token, method: "POST", body });
  await response.body?.cancel();
};

// Only the end of a log is wanted, so no more than that is held.
export const jobLog = async (fullName, jobId, token, keep = 200000) => {
  const response = await send(`${githubConfig().apiUrl}/repos/${fullName}/actions/jobs/${jobId}/logs`, { token, timeout: 60000 });
  const decoder = new TextDecoder();
  let text = "";
  for await (const chunk of response.body) text = (text + decoder.decode(chunk, { stream: true })).slice(-keep);
  return text;
};

// "owner/name", with nothing that could change the address being called.
export const isRepoName = (value) =>
  typeof value === "string" && /^[\w.-]+\/[\w.-]+$/.test(value) && !value.split("/").some((part) => /^\.+$/.test(part));
