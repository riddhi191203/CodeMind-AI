// What can be checked about a written test without running it.
import { builtinModules } from "node:module";

import { analyzeSource, countSyntaxErrors } from "../index/parse.js";
import { resolveImports } from "../index/resolve.js";

const isJs = (language) => language === "javascript" || language === "typescript";

const exportsName = (content, name) =>
  name === "default"
    ? /export\s+default\b|module\.exports\s*=/.test(content)
    : new RegExp(
        `export\\s+(?:async\\s+)?(?:function\\*?|const|let|var|class|type|interface|enum)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b|(?:module\\.)?exports\\.${name}\\b|module\\.exports\\s*=\\s*\\{[^}]*\\b${name}\\b`
      ).test(content);

// Each line: { ok: true | false | null, text }. null means it could not be judged.
export const checkTest = async ({ code, testPath, target, files, deps }) => {
  const results = [];
  const errors = await countSyntaxErrors(testPath, target.language, code);
  results.push(errors === null ? { ok: null, text: "Syntax was not checked" } : { ok: !errors, text: errors ? "It has syntax errors" : "No syntax errors" });

  if (!isJs(target.language)) {
    results.push({ ok: null, text: "Imports were not checked for this language" });
    return results;
  }

  const paths = new Set([...files.map((file) => file.path), testPath]);
  const resolve = (specifier) => resolveImports(testPath, target.language, [specifier], paths)[0];
  const { specifiers } = await analyzeSource(testPath, target.language, code);

  const missing = specifiers.filter((item) => item.startsWith(".") && !resolve(item));
  results.push({ ok: !missing.length, text: missing.length ? `Imports files that don't exist: ${missing.join(", ")}` : "Its file imports resolve" });

  if (!specifiers.some((item) => resolve(item) === target.path)) {
    results.push({ ok: false, text: `It does not import ${target.path}, so it may be testing a copy` });
  }

  const unknown = new Set();
  for (const match of code.matchAll(/import\s+(\w+)?\s*,?\s*(?:\{([^}]*)\})?\s*from\s*["']([^"']+)["']/g)) {
    if (resolve(match[3]) !== target.path) continue;
    const names = (match[2] || "").split(",").map((item) => item.trim().split(/\s+as\s+/)[0]).filter(Boolean);
    if (match[1]) names.push("default");
    for (const name of names) if (!exportsName(target.content, name)) unknown.add(name);
  }
  if (unknown.size) results.push({ ok: false, text: `Imports names the file does not export: ${[...unknown].join(", ")}` });

  const packages = specifiers
    .filter((item) => !/^(\.|node:|@\/)/.test(item))
    .map((item) => item.split("/").slice(0, item.startsWith("@") ? 2 : 1).join("/"))
    .filter((item) => !deps[item] && !builtinModules.includes(item));
  if (packages.length) results.push({ ok: false, text: `Needs packages your project doesn't list: ${[...new Set(packages)].join(", ")}` });

  return results;
};
