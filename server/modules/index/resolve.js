// Turns import specifiers into paths of files in the project.
import { posix } from "node:path";

const EXTENSIONS = [".js", ".jsx", ".ts", ".tsx", ".mjs", ".cjs", ".json"];

const firstExisting = (candidates, paths) => candidates.find((candidate) => paths.has(candidate));

const resolveJavaScript = (from, specifier, paths) => {
  let bases;
  if (specifier.startsWith(".")) bases = [posix.join(posix.dirname(from), specifier)];
  // The usual "@/..." alias for the source folder.
  else if (specifier.startsWith("@/")) bases = [`src/${specifier.slice(2)}`, specifier.slice(2)];
  else return null; // A package.

  for (const base of bases) {
    // TypeScript projects write ".js" for a file that is ".ts".
    const stem = base.replace(/\.(m|c)?jsx?$/, "");
    const found = firstExisting(
      [base, ...EXTENSIONS.map((ext) => base + ext), ...EXTENSIONS.map((ext) => `${stem}${ext}`), ...EXTENSIONS.map((ext) => `${base}/index${ext}`)],
      paths
    );
    if (found) return found;
  }
  return null;
};

const resolvePython = (from, specifier, paths) => {
  const dots = specifier.match(/^\.*/)[0].length;
  const rest = specifier.slice(dots).replaceAll(".", "/");
  let roots;

  if (dots) {
    let folder = posix.dirname(from);
    for (let i = 1; i < dots; i++) folder = posix.dirname(folder);
    roots = [folder];
  } else {
    roots = [".", "src", posix.dirname(from)];
  }

  for (const root of roots) {
    const base = posix.join(root, rest);
    const found = firstExisting([`${base}.py`, posix.join(base, "__init__.py")], paths);
    if (found) return found;
  }
  return null;
};

export const resolveImports = (from, language, specifiers, paths) => {
  const resolve =
    language === "python" ? resolvePython : language === "javascript" || language === "typescript" ? resolveJavaScript : null;
  if (!resolve) return [];

  const found = specifiers.map((specifier) => {
    // "from . import cart" also lists "." itself. When the name after it is a file,
    // that file is the dependency; counting the package too would invent a cycle.
    const namesAModule =
      language === "python" &&
      /^\.+$/.test(specifier) &&
      specifiers.some((other) => other !== specifier && other.startsWith(specifier) && other[specifier.length] !== "." && resolve(from, other, paths));
    return namesAModule ? null : resolve(from, specifier, paths);
  });
  return [...new Set(found.filter((path) => path && path !== from))];
};
