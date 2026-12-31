import assert from "node:assert/strict";
import { test } from "node:test";

import { getEditorPrefs, saveEditorPrefs } from "./editorPrefs.js";

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => store.get(key) ?? null,
  setItem: (key, value) => store.set(key, value),
};

test("editor settings are kept, and bad stored values fall back", () => {
  assert.deepEqual(getEditorPrefs(), { theme: "vs-dark", fontSize: 14, wordWrap: "on" });
  saveEditorPrefs({ theme: "light", fontSize: 18 });
  assert.deepEqual(getEditorPrefs(), { theme: "light", fontSize: 18, wordWrap: "on" });
  store.set("codemind-editor", '{"theme":"neon","fontSize":900}');
  assert.deepEqual(getEditorPrefs(), { theme: "vs-dark", fontSize: 14, wordWrap: "on" });
  store.set("codemind-editor", "not json");
  assert.equal(getEditorPrefs().fontSize, 14);
});
