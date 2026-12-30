import { expect, test } from "@playwright/test";

// Formatting check with a canned answer: no API server or AI calls needed.
const answer = `## Comparison

Use \`Map\` for this:

1. Read the input
2. Store each value

- fast
- simple

| Approach | Time | Notes |
|---|---|---|
| Nested loops | O(n²) | slow<br>simple |
| Set | O(n) | fast |

\`\`\`javascript
const seen = new Set(values);
\`\`\`

\`\`\`
plain block
  keeps its indentation
\`\`\`

> Tip: measure first.
`;

test("AI answers render lists, tables and code blocks", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("codemind-user", JSON.stringify({ name: "Format Check" }));
    localStorage.setItem("codemind-token", "fake");
  });
  await page.route("**/api/chat", (route) =>
    route.fulfill({ body: answer, contentType: "text/plain", headers: { "access-control-allow-origin": "*" } })
  );

  for (const [width, name] of [[1440, "desktop"], [390, "mobile"]]) {
    await page.setViewportSize({ width, height: 1100 });
    await page.goto("/chat");
    const input = page.getByPlaceholder("Ask anything about programming...");
    await input.fill("compare");
    await input.press("Enter");

    const reply = page.getByTestId("message-ai");
    await expect(reply.locator("ol > li")).toHaveCount(2);
    await expect(reply.locator("ul > li")).toHaveCount(2);
    await expect(reply.locator("ol")).toHaveCSS("list-style-type", "decimal");
    await expect(reply.locator("tbody tr")).toHaveCount(2);
    await expect(reply.locator("pre")).toHaveCount(2);
    await expect(reply).not.toContainText("<br>");
    await page.waitForTimeout(1000);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `test-results/screens/markdown-${name}.png` });
  }
});
