import { expect, test } from "@playwright/test";

const { E2E_EMAIL, E2E_PASSWORD } = process.env;

// Collect crashes and failed API calls so they fail the test.
const watch = (page, problems) => {
  page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
  page.on("response", (response) => {
    if (response.url().includes("/api/") && response.status() >= 500) {
      problems.push(`${response.status()} ${response.url()}`);
    }
  });
};

const shot = (page, name) => page.screenshot({ path: `test-results/screens/${name}.png` });

const signIn = async (page, email, password) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/dashboard/);
};

test("public pages, password rules and 404", async ({ page }) => {
  const problems = [];
  watch(page, problems);

  await page.goto("/");
  await shot(page, "01-landing");

  await page.goto("/register");
  const submit = page.getByRole("button", { name: "Create account" });
  await page.getByLabel("Password", { exact: true }).fill("password");
  await expect(submit).toBeDisabled();
  await shot(page, "02-register-weak");
  await page.getByLabel("Password", { exact: true }).fill("Str0ng!pass");
  await expect(submit).toBeEnabled();
  await page.getByLabel("Confirm password").fill("different");
  await expect(page.getByText("The passwords do not match yet.")).toBeVisible();

  await page.goto("/dashboard");
  await expect(page).toHaveURL(/login/);
  await shot(page, "03-login");

  await page.goto("/nope");
  await expect(page.getByText("Page not found")).toBeVisible();

  expect(problems).toEqual([]);
});

test("account lifecycle with a throwaway user", async ({ page }) => {
  const problems = [];
  watch(page, problems);
  const email = `e2e-${Date.now()}@example.com`;

  await page.goto("/register");
  await page.getByLabel("Full name").fill("E2E Temp");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("Str0ng!pass");
  await page.getByLabel("Confirm password").fill("Str0ng!pass");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/dashboard/);
  await shot(page, "04-dashboard-empty");

  await page.goto("/profile?tab=security");
  await page.getByLabel("Current password").fill("Str0ng!pass");
  await page.getByLabel("New password").fill("N3wer!pass");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page.getByText("Password changed")).toBeVisible();
  await shot(page, "05-settings");

  // The fresh token must keep this session alive.
  await page.reload();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();

  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByLabel("Confirm with your password").fill("N3wer!pass");
  await page.getByRole("button", { name: "Delete my account" }).click();
  await expect(page).toHaveURL(/login/);

  expect(problems).toEqual([]);
});

test.describe("signed-in workspace", () => {
  test.skip(!E2E_EMAIL || !E2E_PASSWORD, "Set E2E_EMAIL and E2E_PASSWORD");

  test("review, report, share, chat, editor and history", async ({ page, browser }) => {
    const problems = [];
    watch(page, problems);
    await signIn(page, E2E_EMAIL, E2E_PASSWORD);
    await shot(page, "06-dashboard-before");

    await page.goto("/reviewer");
    await page.locator(".monaco-editor").first().click();
    await page.keyboard.insertText(
      'function findUser(db, name) {\n  return db.query("SELECT * FROM users WHERE name = \'" + name + "\'");\n}'
    );
    await page.getByRole("button", { name: "Bug Fix", exact: true }).click();
    await page.getByRole("button", { name: "Bug Fix Code" }).click();
    await expect(page.getByTestId("score-card")).toBeVisible({ timeout: 90000 });
    await shot(page, "07-reviewer");

    await page.getByRole("link", { name: /Open full report/ }).click();
    await expect(page).toHaveURL(/report\//);
    const reportUrl = page.url();
    await shot(page, "08-report");

    await page.getByRole("tab", { name: "Code diff" }).click();
    await expect(page.locator(".monaco-diff-editor")).toBeVisible();
    await page.waitForTimeout(1500);
    await shot(page, "09-diff");

    await page.getByRole("button", { name: "Share report" }).click();
    const link = await page.getByTestId("share-link").getAttribute("href");

    const visitor = await browser.newPage();
    watch(visitor, problems);
    await visitor.goto(link);
    await expect(visitor.getByTestId("score-card")).toBeVisible();
    await shot(visitor, "10-shared");

    await page.getByRole("button", { name: "Stop sharing" }).click();
    await expect(page.getByTestId("share-link")).toHaveCount(0);
    await visitor.reload();
    await expect(visitor.getByText("no longer available")).toBeVisible();
    await visitor.close();

    await page.goto("/dashboard");
    await expect(page.getByText("Quality score trend")).toBeVisible();
    await shot(page, "11-dashboard");

    await page.goto("/chat");
    const input = page.getByPlaceholder("Ask anything about programming...");
    await input.fill("Remember the number 4817. Reply with just OK.");
    await input.press("Enter");
    await expect(page.getByRole("button", { name: "Send message" })).toBeVisible({ timeout: 60000 });
    await expect(page.getByTestId("message-ai")).toHaveCount(1);
    await input.fill("Which number did I ask you to remember?");
    await input.press("Enter");
    // Assert on the reply itself: the question bubbles must not satisfy this.
    const replies = page.getByTestId("message-ai");
    await expect(replies).toHaveCount(2, { timeout: 60000 });
    await expect(replies.last()).toContainText(/4,?817/, { timeout: 60000 });
    await shot(page, "12-chat");

    await page.goto("/complexity");
    await page.getByRole("button", { name: "Analyze" }).click();
    await expect(page.getByText("Your code is closest to")).toBeVisible({ timeout: 90000 });
    await shot(page, "13-complexity");

    await page.goto("/editor");
    await page.getByRole("button", { name: "Run code" }).click();
    await expect(page.getByTestId("console-output")).toContainText("Hello CodeMind", { timeout: 40000 });
    await shot(page, "14-editor");

    await page.goto("/history");
    await expect(page.getByRole("link", { name: /Open report/ }).first()).toBeVisible();
    await shot(page, "15-history");

    await page.setViewportSize({ width: 390, height: 844 });
    for (const [path, name] of [["/dashboard", "16-mobile-dashboard"], ["/reviewer", "17-mobile-reviewer"]]) {
      await page.goto(path);
      await page.waitForTimeout(1500);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, `${path} scrolls sideways`).toBeLessThanOrEqual(0);
      await shot(page, name);
    }

    // Remove the reports this run created.
    const token = await page.evaluate(() => localStorage.getItem("codemind-token"));
    const api = process.env.E2E_API_URL || "http://localhost:5000";
    const headers = { authorization: `Bearer ${token}` };
    const { reviews } = await (await page.request.get(`${api}/api/review/history`, { headers })).json();
    const started = test.info().config.metadata.startedAt;
    for (const item of reviews.filter((r) => Date.parse(r.createdAt) >= started)) {
      await page.request.delete(`${api}/api/review/${item._id}`, { headers });
    }

    expect(reportUrl).toContain("/report/");
    expect(problems).toEqual([]);
  });
});
