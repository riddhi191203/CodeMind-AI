import assert from "node:assert/strict";
import { test } from "node:test";
import { edgePath, folderOf, layoutFolders, toMermaid, visibleFolders } from "./architecture.js";

const graph = {
  nodes: [
    { name: "src", layer: 0 },
    { name: "src/a", layer: 1 },
    { name: 'src/"b"', layer: 1 },
  ],
  edges: [
    { from: "src", to: "src/a", count: 3 },
    { from: "src/a", to: 'src/"b"', count: 1 },
  ],
};

test("files are grouped by their first folders", () => {
  assert.equal(folderOf("a/b/c.js", 1), "a");
  assert.equal(folderOf("a/b/c.js", 5), "a/b");
  assert.equal(folderOf("c.js", 2), "(root)");
});

test("columns follow the layers and boxes never overlap", () => {
  const { boxes, at } = layoutFolders(graph);
  assert.ok(at.get("src").x < at.get("src/a").x);
  assert.equal(new Set(boxes.map((box) => `${box.x},${box.y}`)).size, 3);
  assert.match(edgePath(at.get("src/a"), at.get('src/"b"')), /^M \d+/);
});

test("a large diagram keeps the most connected folders", () => {
  const shown = visibleFolders(graph, 2);
  assert.deepEqual(shown.nodes.map((node) => node.name), ["src/a", "src"]);
  assert.equal(shown.edges.length, 1);
  assert.equal(shown.hidden, 1);
});

test("the Mermaid text escapes quotes in folder names", () => {
  assert.equal(
    toMermaid(graph),
    'flowchart LR\n  n0["src"]\n  n1["src/a"]\n  n2["src/#quot;b#quot;"]\n  n0 -->|3| n1\n  n1 -->|1| n2'
  );
});
