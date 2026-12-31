// Decides what from an uploaded project is worth keeping, and hides secrets.
import { TextDecoder } from "node:util";

const SKIPPED_FOLDERS = new Set([
  ".git", "node_modules", "bower_components", "vendor", "dist", "build", "out", "coverage",
  "target", ".next", ".nuxt", ".cache", ".venv", "venv", "__pycache__", ".idea", ".gradle",
  "__MACOSX",
]);

const LOCKFILES = new Set([
  "package-lock.json", "yarn.lock", "pnpm-lock.yaml", "composer.lock", "cargo.lock",
  "poetry.lock", "pipfile.lock", "gemfile.lock", "go.sum",
]);

const BINARY = /\.(png|jpe?g|gif|webp|bmp|ico|tiff?|psd|pdf|zip|gz|tgz|bz2|xz|rar|7z|jar|war|class|exe|dll|so|dylib|bin|o|a|lib|pyc|wasm|woff2?|ttf|otf|eot|mp[34]|avi|mov|webm|wav|ogg|flac|sqlite|db|docx?|xlsx?|pptx?)$/i;
const GENERATED = /(\.min\.(js|css)|\.map|\.snap|\.log)$/i;
const SECRET_NAME = /^(\.env(\..+)?|\.npmrc|\.pypirc|\.netrc|\.htpasswd|id_(rsa|dsa|ecdsa|ed25519)|credentials(\.json)?|service[-_]?account.*\.json|secrets?\.(json|ya?ml|toml)|.*\.(pem|key|p12|pfx|keystore|jks))$/i;
const SAMPLE_ENV = /^\.env\.(example|sample|template)$/i;

const LANGUAGES = {
  js: "javascript", jsx: "javascript", mjs: "javascript", cjs: "javascript",
  ts: "typescript", tsx: "typescript", py: "python", java: "java", kt: "kotlin",
  cpp: "cpp", cc: "cpp", cxx: "cpp", hpp: "cpp", c: "c", h: "c", go: "go", rs: "rust",
  php: "php", rb: "ruby", cs: "csharp", swift: "swift", sh: "shell", sql: "sql",
  html: "html", css: "css", scss: "scss", json: "json", yml: "yaml", yaml: "yaml",
  md: "markdown", xml: "xml", vue: "html", svelte: "html",
};

export const languageOf = (path) => {
  const name = path.split("/").at(-1).toLowerCase();
  if (name === "dockerfile") return "dockerfile";
  return LANGUAGES[name.split(".").at(-1)] || "plaintext";
};

// Why a file is left out, judged from its path alone; null if it may be kept.
export const skipReason = (path) => {
  const parts = path.split("/");
  const name = parts.at(-1);

  if (parts.slice(0, -1).some((folder) => SKIPPED_FOLDERS.has(folder))) return "dependency or build folder";
  if (SECRET_NAME.test(name) && !SAMPLE_ENV.test(name)) return "may hold secrets";
  if (LOCKFILES.has(name.toLowerCase())) return "lockfile";
  if (BINARY.test(name)) return "binary";
  if (GENERATED.test(name)) return "generated";
  return null;
};

const decoder = new TextDecoder("utf-8", { fatal: true });

// The text of a file, or null when it isn't text.
export const decodeText = (buffer) => {
  if (buffer.includes(0)) return null;
  try {
    return decoder.decode(buffer);
  } catch {
    return null;
  }
};

const SECRET_VALUES = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(-----END [A-Z ]*PRIVATE KEY-----|$)/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bgh[pousr]_[A-Za-z0-9]{36,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{60,}\b/g,
  /\bgsk_[A-Za-z0-9]{40,}\b/g,
  /\bsk-[A-Za-z0-9_-]{32,}\b/g,
  /\bxkeysib-[a-f0-9]{40,}\b/g,
  /\bxox[abprs]-[A-Za-z0-9-]{20,}\b/g,
  /\bAIza[0-9A-Za-z_-]{35}\b/g,
];
// The user and password inside a connection string.
const URL_PASSWORD = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/:@'"`${}<>]+:[^\s/@'"`${}<>]+@/gi;

// Best effort: catches well-known key formats, not every possible secret.
export const redactSecrets = (text) =>
  SECRET_VALUES.reduce((result, pattern) => result.replace(pattern, "[REDACTED]"), text).replace(
    URL_PASSWORD,
    "$1[REDACTED]@"
  );
