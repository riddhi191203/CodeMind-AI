// GitHub App settings. The feature is off until all of them are present.

// Render keeps line breaks, but a key can also be given with "\n" or as base64.
const privateKey = (value) => {
  if (!value) return "";
  const text = value.includes("-----BEGIN") ? value : Buffer.from(value, "base64").toString("utf8");
  return text.replaceAll("\\n", "\n");
};

export const githubConfig = () => ({
  appId: process.env.GITHUB_APP_ID,
  slug: process.env.GITHUB_APP_SLUG,
  clientId: process.env.GITHUB_CLIENT_ID,
  clientSecret: process.env.GITHUB_CLIENT_SECRET,
  privateKey: privateKey(process.env.GITHUB_PRIVATE_KEY),
  webhookSecret: process.env.GITHUB_WEBHOOK_SECRET,
  // Changed only by the tests.
  apiUrl: process.env.GITHUB_API_URL || "https://api.github.com",
  webUrl: process.env.GITHUB_WEB_URL || "https://github.com",
});

export const githubConfigured = () => Object.values(githubConfig()).every(Boolean);
