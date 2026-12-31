// What can be said about a project from its code alone, without any AI.
import { resolveImports } from "../index/resolve.js";

const TEST = /(^|\/)(tests?|__tests__|e2e|spec)\/|\.(test|spec)\./i;
const SERVER_LIBRARY = /(?:require\(|from\s+)["'](express|fastify|koa-router|@koa\/router|hono)["']/;
const METHODS = "get|post|put|patch|delete";
const REFERENCE_CHARS = 150000;

const isJs = (file) => file.language === "javascript" || file.language === "typescript";
const lineAt = (text, index) => text.slice(0, index).split("\n").length;

// Which other files each router is mounted in, from app.use("/prefix", router).
const mountsOf = (files) => {
  const paths = new Set(files.map((file) => file.path));
  const mounts = new Map();

  for (const file of files.filter(isJs)) {
    const imported = new Map(
      [...file.content.matchAll(/(?:import\s+(\w+)\s+from\s+|(?:const|let|var)\s+(\w+)\s*=\s*require\(\s*)["']([^"']+)["']/g)]
        .map((match) => [match[1] || match[2], match[3]])
    );
    for (const match of file.content.matchAll(/\b\w+\.use\(\s*["'`](\/[^"'`]*)["'`]\s*,([^;]*)\)\s*;/g)) {
      for (const [name] of match[2].matchAll(/\w+/g)) {
        const specifier = imported.get(name);
        const [child] = specifier ? resolveImports(file.path, file.language, [specifier], paths) : [];
        if (child) mounts.set(child, { parent: file.path, prefix: match[1] });
      }
    }
  }
  return mounts;
};

const prefixOf = (path, mounts, seen = new Set()) => {
  const mount = mounts.get(path);
  if (!mount || seen.has(path)) return "";
  seen.add(path);
  return prefixOf(mount.parent, mounts, seen) + mount.prefix;
};

const join = (prefix, path) => `${prefix}${path === "/" && prefix ? "" : path}`.replace(/\/{2,}/g, "/");

export const findRoutes = (files) => {
  const mounts = mountsOf(files);
  const routes = [];

  for (const file of files) {
    if (TEST.test(file.path)) continue;

    if (isJs(file)) {
      const lines = file.content.split("\n");
      const serves = SERVER_LIBRARY.test(file.content);
      const prefix = prefixOf(file.path, mounts);
      for (const symbol of file.symbols || []) {
        if (symbol.kind !== "route") continue;
        // "api.get(...)" in a browser app is a request, not a route.
        const source = lines.slice(symbol.startLine - 1, symbol.startLine + 1).join(" ");
        const receiver = source.match(new RegExp(`(\\w+)\\s*\\.\\s*(?:${METHODS})\\s*\\(`))?.[1];
        if (!serves && !/^(app|router)$/i.test(receiver || "")) continue;

        const [method, path] = symbol.name.split(" ");
        routes.push({ method, path: join(prefix, path), file: file.path, line: symbol.startLine });
      }
    } else if (file.language === "python") {
      const pattern = new RegExp(`@\\w+\\.(${METHODS}|route)\\(\\s*["']([^"']*)["']([^)]*)\\)`, "g");
      for (const match of file.content.matchAll(pattern)) {
        const methods = match[1] === "route" ? (match[3].match(/methods\s*=\s*\[([^\]]*)\]/)?.[1].match(/\w+/g) ?? ["GET"]) : [match[1]];
        for (const method of methods) {
          routes.push({ method: method.toUpperCase(), path: match[2] || "/", file: file.path, line: lineAt(file.content, match.index) });
        }
      }
    }
  }
  return routes.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
};

const cell = (text) => text.replaceAll("|", "\\|");

export const apiDocument = (files) => {
  const routes = findRoutes(files);
  if (!routes.length) {
    return "# API routes\n\nNo routes were found. Express-style and Python decorator routes are recognised.\n";
  }
  return [
    "# API routes",
    `${routes.length} routes, read from the code. Prefixes added at run time, or by Python blueprints, may be missing.`,
    ["| Method | Path | Defined in |", "| --- | --- | --- |", ...routes.map((r) => `| ${r.method} | \`${cell(r.path)}\` | \`${cell(r.file)}:${r.line}\` |`)].join("\n"),
  ].join("\n\n") + "\n";
};

export const referenceDocument = (files) => {
  const parts = ["# Code reference", "Functions and classes, read from the code."];
  let size = 0;
  let left = 0;

  for (const file of [...files].sort((a, b) => a.path.localeCompare(b.path))) {
    const symbols = (file.symbols || []).filter((symbol) => symbol.kind !== "route");
    if (!symbols.length || TEST.test(file.path)) continue;

    const lines = file.content.split("\n");
    const section = `## ${file.path}\n\n${symbols
      .map((symbol) => {
        const signature = (lines[symbol.startLine - 1] || "").trim().replace(/\s*[{:]\s*$/, "").slice(0, 120).replaceAll("`", "'");
        return `- **${symbol.name}** (${symbol.kind}, line ${symbol.startLine}): \`${signature}\``;
      })
      .join("\n")}`;

    if (size + section.length > REFERENCE_CHARS) left += 1;
    else {
      size += section.length;
      parts.push(section);
    }
  }
  if (left) parts.push(`_${left} more files are left out to keep this readable._`);
  if (parts.length === 2) parts.push("No functions or classes were found.");
  return `${parts.join("\n\n")}\n`;
};

const packagesOf = (files) =>
  files
    .filter((file) => /(^|\/)package\.json$/.test(file.path))
    .sort((a, b) => a.path.length - b.path.length)
    .flatMap((file) => {
      try {
        return [{ path: file.path, ...JSON.parse(file.content) }];
      } catch {
        return [];
      }
    });

export const environmentNames = (files) =>
  [...new Set(
    files.filter((file) => !TEST.test(file.path)).flatMap((file) =>
      [...file.content.matchAll(/(?:process\.env\.|import\.meta\.env\.|os\.environ(?:\.get)?[[(]\s*["']|os\.getenv\(\s*["'])([A-Z][A-Z0-9_]+)/g)].map((m) => m[1])
    )
  )].sort();

const cap = (text, size) => (text.length > size ? `${text.slice(0, text.lastIndexOf("\n", size))}\n...` : text);

// The summary of the project the AI writes from.
export const factsFor = (files) => {
  const paths = files.map((file) => file.path).sort();
  const importers = new Map();
  for (const file of files) for (const target of file.imports || []) importers.set(target, (importers.get(target) || 0) + 1);

  const central = [...files]
    .filter((file) => !TEST.test(file.path) && (file.symbols || []).length)
    .sort((a, b) => (importers.get(b.path) || 0) - (importers.get(a.path) || 0))
    .slice(0, 12)
    .map((file) => `${file.path}: ${file.symbols.slice(0, 8).map((symbol) => symbol.name).join(", ")}`);

  const readme = files.filter((file) => /(^|\/)readme\.md$/i.test(file.path)).sort((a, b) => a.path.length - b.path.length)[0];
  const packages = packagesOf(files).slice(0, 4).map((item) =>
    `${item.path}: name ${item.name || "-"}; scripts ${JSON.stringify(item.scripts || {})}; dependencies ${Object.keys(item.dependencies || {}).join(", ") || "none"}`
  );

  return [
    `FILES (${paths.length}):\n${cap(paths.join("\n"), 3000)}`,
    packages.length && `PACKAGES:\n${cap(packages.join("\n"), 2000)}`,
    `ENVIRONMENT VARIABLES READ: ${environmentNames(files).join(", ") || "none"}`,
    `ROUTES:\n${cap(findRoutes(files).map((r) => `${r.method} ${r.path} (${r.file})`).join("\n") || "none", 2000)}`,
    `MOST USED FILES AND WHAT THEY DEFINE:\n${cap(central.join("\n"), 2000)}`,
    readme && `EXISTING README (may be out of date):\n${readme.content.slice(0, 2000)}`,
  ].filter(Boolean).join("\n\n");
};
