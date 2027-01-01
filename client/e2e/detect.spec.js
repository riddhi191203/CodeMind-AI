import { expect, test } from "@playwright/test";

// The run request is faked, so this uses no code execution quota.
test("pasted or typed code selects its language", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.addInitScript(() => {
    localStorage.setItem("codemind-user", JSON.stringify({ name: "Detect" }));
    localStorage.setItem("codemind-token", "fake");
  });
  const sent = [];
  await page.route("**/api/editor/run", (route) => {
    if (route.request().method() === "POST") sent.push(route.request().postDataJSON().language);
    return route.fulfill({ json: { output: "ok" }, headers: { "access-control-allow-origin": "*" } });
  });

  const paste = async (target, code) => {
    await target.click();
    await page.keyboard.press("Control+A");
    await page.evaluate((text) => navigator.clipboard.writeText(text), code);
    await page.keyboard.press("Control+V");
  };

  await page.goto("/editor");
  const picker = page.getByLabel("Language", { exact: true });
  const editor = page.locator(".monaco-editor").first();

  await paste(editor, 'def greet():\n    print("hi")\n');
  await expect(picker).toHaveValue("python");
  await paste(editor, 'package main\n\nimport "fmt"\n\nfunc main() { fmt.Println("hi") }');
  await expect(picker).toHaveValue("go");

  // Picked the wrong language by hand: Run corrects it.
  await paste(editor, 'print("hi")');
  await picker.selectOption("javascript");
  await page.getByRole("button", { name: "Run code" }).click();
  await expect.poll(() => sent).toEqual(["python"]);
  await expect(picker).toHaveValue("python");

  await page.goto("/reviewer");
  await paste(page.locator(".monaco-editor").first(), '#include <iostream>\nint main() { std::cout << 1; }');
  await expect(page.locator("select")).toHaveValue("cpp");

  await page.goto("/complexity");
  await paste(page.locator(".monaco-editor").first(), "def f(n):\n    return n\n");
  await expect(page.locator("select")).toHaveValue("python");
});
