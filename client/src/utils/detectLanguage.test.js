import assert from "node:assert/strict";
import { test } from "node:test";

import { detectLanguage, languageToSwitchTo } from "./detectLanguage.js";

const samples = {
  javascript: ['console.log("Hello CodeMind");', "function add(a, b) {\n  return a + b;\n}", "const x = items.map((i) => i.id);", 'import React from "react";'],
  typescript: ["function add(a: number, b: number): number {\n  return a + b;\n}", "interface User {\n  id: number;\n}"],
  python: ['print("Hello CodeMind")', "def divide(a, b):\n    return a / b\n\nprint(divide(10, 0))", "import os\nfor f in os.listdir():\n    print(f)", "class A:\n    def __init__(self):\n        self.x = 1", "def f(name: str) -> str:\n    return name"],
  java: ['public class Main {\n  public static void main(String[] args) {\n    System.out.println("hi");\n  }\n}'],
  cpp: ['#include <iostream>\nint main() { std::cout << "hi"; }'],
  c: ['#include <stdio.h>\nint main() { printf("hi"); }'],
  go: ['package main\n\nimport "fmt"\n\nfunc main() {\n  fmt.Println("hi")\n}'],
  rust: ['fn main() {\n  println!("hi");\n}'],
  php: ['<?php\necho "hi";'],
};

for (const [language, programs] of Object.entries(samples)) {
  test(`recognises ${language}`, () => {
    for (const program of programs) assert.equal(detectLanguage(program), language, program);
  });
}

test("stays quiet when unsure", () => {
  for (const text of ["", "x = 1", "hello world", "// just a comment"]) {
    assert.equal(detectLanguage(text), null, text);
  }
});

test("ignores words inside strings", () => {
  assert.equal(detectLanguage('console.log("def main(): System.out.println");'), "javascript");
});

test("keeps a compatible choice", () => {
  assert.equal(languageToSwitchTo('#include <stdio.h>\nint main() { printf("x"); }', "cpp"), null);
  assert.equal(languageToSwitchTo('print("x")', "javascript"), "python");
});
