// Marks names in AI-written text that are nowhere in the project.
import { findRoutes } from "./facts.js";

const MARK = " *(not found in the code)*";

export const checkNames = (markdown, files) => {
  const paths = files.map((file) => file.path);
  const code = files.map((file) => file.content).join("\n");
  const scripts = new Set(
    files.filter((file) => /(^|\/)package\.json$/.test(file.path)).flatMap((file) => {
      try {
        return Object.keys(JSON.parse(file.content).scripts || {});
      } catch {
        return [];
      }
    })
  );

  // Full paths, prefixes included: the code itself only holds the parts.
  const routes = findRoutes(files).map((route) => route.path);
  const isRoute = (path) => routes.some((route) => route === path || route.startsWith(`${path.replace(/\/$/, "")}/`)) || code.includes(path);
  const isPathStart = (start) => paths.some((path) => path.startsWith(start) || path.includes(`/${start}`));

  const exists = (token) => {
    const request = token.match(/^(?:GET|POST|PUT|PATCH|DELETE) (\/\S*)$/);
    if (request) return exists(request[1]);
    const script = token.match(/^(?:npm|pnpm|yarn) run ([\w:.-]+)$/);
    if (script) return scripts.has(script[1]);
    // Commands and phrases can't be judged this way.
    if (/\s/.test(token)) return true;

    // "NAME=value": the setting is what has to exist.
    const setting = token.match(/^([A-Z][A-Z0-9_]+)=/);
    if (setting) return code.includes(setting[1]);

    // A component written as a tag.
    const tag = token.match(/^<\/?([\w.]+)\s*\/?>$/);
    if (tag) return code.includes(tag[1]);

    // A pattern such as "routes/*.js" or "/api/items/{id}": check what comes before the blank.
    const [start] = token.split(/[*<{…]/);
    if (start !== token) {
      if (start.startsWith("/")) return routes.some((route) => route.startsWith(start)) || code.includes(start);
      return !start || isPathStart(start) || code.includes(start);
    }

    const name = token.replace(/\(.*\)$/, "").replace(/^\.\//, "").replace(/\/+$/, "").replace(/:\d+(-\d+)?$/, "");
    if (!name || !/[A-Za-z]/.test(name)) return true;
    if (name.startsWith("/")) return isRoute(name);

    // "authMiddleware.protect": a file and something inside it.
    const member = name.match(/^([\w$-]+)\.([\w$]+)$/);
    if (member && code.includes(member[2]) && paths.some((path) => path.split("/").at(-1).split(".")[0] === member[1])) return true;
    return (
      code.includes(name) ||
      paths.some((path) => path === name || path.endsWith(`/${name}`) || path.startsWith(`${name}/`) || path.includes(`/${name}/`))
    );
  };

  const unconfirmed = new Set();
  // Code blocks are left as they are.
  const content = markdown
    .split(/(```[\s\S]*?(?:```|$))/)
    .map((part, index) =>
      index % 2
        ? part
        : part.replace(/`([^`\n]+)`/g, (match, token) => {
            if (exists(token.trim())) return match;
            unconfirmed.add(token.trim());
            return match + MARK;
          })
    )
    .join("");

  return { content, unconfirmed: [...unconfirmed].slice(0, 30) };
};
