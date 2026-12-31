// Works out how a project tests its code, and where a new test file belongs.
import { posix } from "node:path";

export const TEST_FILE = /(^|\/)(tests?|__tests__|spec|e2e)\/|\.(test|spec)\.\w+$|_test\.(go|py|rs)$|(^|\/)test_[^/]+\.py$|Test\.(java|php)$/;
// Written tests often wait too little, so the model is told the order.
export const JS_TIMING = `In Node, process.nextTick and resolved promises run BEFORE setImmediate and setTimeout callbacks, so
awaiting them does not wait for those. To let such callbacks run, use await new Promise(setImmediate), twice
when one schedules another, or use fake timers.`;

export const SUPPORTED = new Set(["javascript", "typescript", "python", "go", "java", "rust", "php"]);

const folderOf = (path) => (posix.dirname(path) === "." ? "" : `${posix.dirname(path)}/`);
const nameOf = (path) => posix.basename(path).replace(/\.\w+$/, "");

// The nearest package.json above the file: a monorepo has several.
export const packageFor = (path, files) => {
  let folder = folderOf(path);
  for (;;) {
    const file = files.find((item) => item.path === `${folder}package.json`);
    if (file) {
      try {
        const data = JSON.parse(file.content);
        return { root: folder, data, deps: { ...data.dependencies, ...data.devDependencies } };
      } catch {
        return { root: folder, data: {}, deps: {} };
      }
    }
    if (!folder) return { root: "", data: {}, deps: {} };
    folder = folderOf(folder.slice(0, -1));
  }
};

// The existing test most like the one to write: same name, then nearest folder.
const exampleFor = (target, files, root) => {
  const name = nameOf(target.path).toLowerCase();
  const shared = (path) => {
    const a = path.split("/");
    const b = target.path.split("/");
    let same = 0;
    while (same < a.length && a[same] === b[same]) same += 1;
    return same;
  };
  return files
    .filter((file) => file.language === target.language && TEST_FILE.test(file.path) && file.path.startsWith(root))
    .sort((a, b) => Number(nameOf(b.path).toLowerCase().includes(name)) - Number(nameOf(a.path).toLowerCase().includes(name)) || shared(b.path) - shared(a.path))[0];
};

const javascriptFramework = (target, pack, example) => {
  const { deps, data } = pack;
  if (deps.vitest) return "Vitest";
  if (deps.jest) return "Jest";
  if (deps.mocha) return "Mocha";
  if (/node (--[\w-]+ )*--test/.test(data.scripts?.test || "") || /["']node:test["']/.test(example?.content || "")) return "node:test";
  return null;
};

const detect = (target, files, pack, example) => {
  const mentions = (pattern, names) => files.some((file) => names.test(file.path) && pattern.test(file.content));

  switch (target.language) {
    case "javascript":
    case "typescript": {
      const found = javascriptFramework(target, pack, example);
      if (found) return { framework: found, found: true };
      const react = /\.[jt]sx$/.test(target.path);
      return { framework: react ? "Vitest" : "node:test", found: false };
    }
    case "python": {
      const pytest = mentions(/pytest/, /(requirements[^/]*\.txt|pyproject\.toml|conftest\.py|setup\.cfg)$/) || /\bpytest\b|^def test_/m.test(example?.content || "");
      return pytest ? { framework: "pytest", found: true } : { framework: "unittest", found: Boolean(example) };
    }
    case "go":
      return { framework: "Go testing", found: true };
    case "rust":
      return { framework: "Rust #[test]", found: true };
    case "java": {
      const old = mentions(/<artifactId>junit<\/artifactId>|['"]junit:junit:4/, /(pom\.xml|build\.gradle(\.kts)?)$/);
      return { framework: old ? "JUnit 4" : "JUnit 5", found: mentions(/junit/i, /(pom\.xml|build\.gradle(\.kts)?)$/) };
    }
    default:
      return { framework: "PHPUnit", found: mentions(/phpunit/, /composer\.json$/) };
  }
};

const testPathFor = (target, example, files, root) => {
  const folder = folderOf(target.path);
  const name = nameOf(target.path);
  const extension = posix.extname(target.path);
  // Tests kept beside the code, or gathered in their own folder?
  const beside = example && files.some((file) => file !== example && !TEST_FILE.test(file.path) && folderOf(file.path) === folderOf(example.path));
  const where = example && !beside ? folderOf(example.path) : null;

  switch (target.language) {
    case "javascript":
    case "typescript": {
      const suffix = example?.path.match(/\.(test|spec)\./)?.[1] || "test";
      return `${where ?? folder}${name}.${suffix}${extension}`;
    }
    case "python":
      return `${where ?? (example ? folder : `${root}tests/`)}test_${name}.py`;
    case "go":
      return `${folder}${name}_test.go`;
    case "java":
      return `${folder.replace("src/main/java", "src/test/java")}${name}Test.java`;
    case "rust":
      return `${root}tests/${name}_test.rs`;
    default:
      return `${where ?? `${root}tests/`}${name}Test.php`;
  }
};

export const planFor = (target, files) => {
  const pack = packageFor(target.path, files);
  const example = exampleFor(target, files, pack.root);
  const { framework, found } = detect(target, files, pack, example);

  let testPath = testPathFor(target, example, files, pack.root);
  // Never aimed at a file that is already there.
  if (files.some((file) => file.path === testPath)) {
    testPath = testPath.replace(/(\.(test|spec)\.\w+|_test\.\w+|Test\.\w+|\.\w+)$/, ".generated$1");
  }
  return { framework, found, testPath, example, pack };
};

// How a JavaScript test at `from` imports `to`.
export const specifierFor = (from, to) => {
  const relative = posix.relative(posix.dirname(from), to);
  return relative.startsWith(".") ? relative : `./${relative}`;
};
