// Finds the functions, classes, routes and imports in a source file with
// Tree-sitter. Parsing only reads the code; nothing from a project is ever run.
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const TreeSitter = require("@vscode/tree-sitter-wasm");

const JAVASCRIPT = {
  function_declaration: "function",
  generator_function_declaration: "function",
  class_declaration: "class",
  method_definition: "method",
};
const TYPESCRIPT = {
  ...JAVASCRIPT,
  abstract_class_declaration: "class",
  interface_declaration: "interface",
  type_alias_declaration: "type",
  enum_declaration: "enum",
};
const C_LIKE = { function_definition: "function", class_specifier: "class", struct_specifier: "struct" };

// [grammar, node types that are symbols]
const GRAMMARS = {
  javascript: ["javascript", JAVASCRIPT],
  typescript: ["typescript", TYPESCRIPT],
  tsx: ["tsx", TYPESCRIPT],
  python: ["python", { function_definition: "function", class_definition: "class" }],
  java: ["java", { class_declaration: "class", interface_declaration: "interface", method_declaration: "method", enum_declaration: "enum" }],
  go: ["go", { function_declaration: "function", method_declaration: "method", type_spec: "type" }],
  rust: ["rust", { function_item: "function", struct_item: "struct", enum_item: "enum", trait_item: "trait", impl_item: "impl" }],
  php: ["php", { function_definition: "function", class_declaration: "class", method_declaration: "method" }],
  c: ["cpp", C_LIKE],
  cpp: ["cpp", C_LIKE],
};

const parsers = new Map();
let ready;

const parserFor = async (grammar) => {
  if (!parsers.has(grammar)) {
    parsers.set(
      grammar,
      (async () => {
        await (ready ??= TreeSitter.Parser.init());
        const language = await TreeSitter.Language.load(
          require.resolve(`@vscode/tree-sitter-wasm/wasm/tree-sitter-${grammar}.wasm`)
        );
        const parser = new TreeSitter.Parser();
        parser.setLanguage(language);
        return parser;
      })()
    );
  }
  return parsers.get(grammar);
};

const FUNCTION_VALUES = new Set(["arrow_function", "function_expression", "class"]);
const ROUTE_METHODS = new Set(["get", "post", "put", "patch", "delete"]);

const stringValue = (node) =>
  node && /^(string|template_string)$/.test(node.type) ? node.text.slice(1, -1) : null;

// C and C++ bury the name inside nested declarators.
const nameOf = (node) => {
  let target = node.childForFieldName("name") || node.childForFieldName("type");
  if (!target) {
    target = node.childForFieldName("declarator");
    while (target?.childForFieldName("declarator")) target = target.childForFieldName("declarator");
  }
  return target?.text.slice(0, 80);
};

const symbolAt = (node, kind, name) => ({
  name,
  kind,
  startLine: node.startPosition.row + 1,
  endLine: node.endPosition.row + 1,
});

const inspectJavaScript = (node, symbols, specifiers) => {
  if (node.type === "import_statement" || node.type === "export_statement") {
    const source = stringValue(node.childForFieldName("source"));
    if (source) specifiers.push(source);
  } else if (node.type === "variable_declarator") {
    const value = node.childForFieldName("value");
    const name = node.childForFieldName("name");
    if (value && name && FUNCTION_VALUES.has(value.type)) {
      symbols.push(symbolAt(node.parent, value.type === "class" ? "class" : "function", name.text.slice(0, 80)));
    }
  } else if (node.type === "call_expression") {
    const callee = node.childForFieldName("function");
    const first = node.childForFieldName("arguments")?.namedChild(0);
    const value = stringValue(first);
    if (!callee || value === null) return;

    if (callee.type === "import" || callee.text === "require") {
      specifiers.push(value);
    } else if (callee.type === "member_expression" && value.startsWith("/")) {
      // Express-style routes, so "where is POST /login handled" can be answered.
      const method = callee.childForFieldName("property")?.text;
      if (ROUTE_METHODS.has(method)) {
        symbols.push(symbolAt(node, "route", `${method.toUpperCase()} ${value.slice(0, 70)}`));
      }
    }
  }
};

const inspectPython = (node, specifiers) => {
  if (node.type === "import_statement") {
    for (const child of node.namedChildren) {
      specifiers.push((child.childForFieldName("name") || child).text);
    }
  } else if (node.type === "import_from_statement") {
    const module = node.childForFieldName("module_name")?.text;
    if (!module) return;
    specifiers.push(module);
    // "from . import cart" names a module, not a member.
    for (const name of node.childrenForFieldName("name")) {
      const imported = (name.childForFieldName("name") || name).text;
      specifiers.push(module.endsWith(".") ? `${module}${imported}` : `${module}.${imported}`);
    }
  }
};

export const grammarFor = (path, language) =>
  /\.[jt]sx$/i.test(path) && language === "typescript" ? "tsx" : language;

// How many broken or missing pieces the parser finds; null for other languages.
export const countSyntaxErrors = async (path, language, content) => {
  const config = GRAMMARS[grammarFor(path, language)];
  if (!config) return null;

  const tree = (await parserFor(config[0])).parse(content);
  let count = 0;
  const stack = [tree.rootNode];
  while (stack.length) {
    const node = stack.pop();
    if (node.type === "ERROR" || node.isMissing) count += 1;
    if (node.hasError) for (let i = 0; i < node.childCount; i++) stack.push(node.child(i));
  }
  tree.delete();
  return count;
};

// Symbols and import specifiers. Unsupported languages give empty lists.
export const analyzeSource = async (path, language, content) => {
  const config = GRAMMARS[grammarFor(path, language)];
  if (!config) return { symbols: [], specifiers: [] };

  const [grammar, types] = config;
  const tree = (await parserFor(grammar)).parse(content);
  const symbols = [];
  const specifiers = [];

  // A loop rather than recursion: generated code can nest very deeply.
  const stack = [tree.rootNode];
  while (stack.length) {
    const node = stack.pop();
    const kind = types[node.type];

    if (kind) {
      const name = nameOf(node);
      // Include the decorators above a Python definition.
      const whole = node.parent?.type === "decorated_definition" ? node.parent : node;
      if (name) symbols.push(symbolAt(whole, kind, name));
    }
    if (grammar === "python") inspectPython(node, specifiers);
    else if (grammar === "javascript" || grammar === "typescript" || grammar === "tsx") {
      inspectJavaScript(node, symbols, specifiers);
    }

    for (let i = node.namedChildCount - 1; i >= 0; i--) stack.push(node.namedChild(i));
  }
  tree.delete();

  return {
    symbols: symbols.sort((a, b) => a.startLine - b.startLine).slice(0, 500),
    specifiers: [...new Set(specifiers)].slice(0, 200),
  };
};
