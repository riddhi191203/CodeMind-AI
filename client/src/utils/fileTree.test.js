import assert from "node:assert/strict";
import { test } from "node:test";

import { buildTree } from "./fileTree.js";

test("nests paths into folders, in order", () => {
  const tree = buildTree([{ path: "z.js" }, { path: "src/lib/b.js" }, { path: "src/a.js" }, { path: "a.md" }]);

  assert.deepEqual(tree.files.map((file) => file.name), ["a.md", "z.js"]);
  assert.equal(tree.folders[0].name, "src");
  assert.equal(tree.folders[0].folders[0].path, "src/lib");
  assert.equal(tree.folders[0].folders[0].files[0].path, "src/lib/b.js");
});
