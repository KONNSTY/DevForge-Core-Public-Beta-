import { test, expect } from "@playwright/test";

test("home, track navigation and dashboard render on desktop and mobile", async ({ page }) => {
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Learn to code. Build real things." })).toBeVisible();
  await page.getByRole("link", { name: "Start learning" }).click();
  await expect(page.getByRole("searchbox", { name: "Find a lesson or learning path" })).toBeVisible();
  await page.getByRole("searchbox").fill("Python");
  await expect(page.getByRole("link", { name: /Python: Funktionen und Typen/ })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Your learning dashboard" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Export" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("practice feedback handles a successful mocked runner response", async ({ page }) => {
  await page.route("**/api/execute", route => {
    expect(route.request().postDataJSON()).toEqual({ language: "python", code: "print(sum([12, 3, 45]))" });
    return route.fulfill({ json: { success: true, logs: ["60"] } });
  });
  await page.goto("/lab");
  await page.getByRole("textbox").fill("print(sum([12, 3, 45]))");
  await page.getByRole("button", { name: "Run & check" }).click();
  await expect(page.getByText("Passed: output matches the expected result.")).toBeVisible();
});

test("JavaScript executes in the browser and checks actual output", async ({ page }) => {
  await page.goto("/lab");
  await page.getByRole("button", { name: /Transform a list.*javascript/ }).click();
  await page.getByRole("textbox").fill("for (const n of [1, 2, 3]) console.log(n * 2);");
  await page.getByRole("button", { name: "Run & check" }).click();
  await expect(page.getByText("Passed: output matches the expected result.")).toBeVisible();
});

test("invalid lesson route is handled", async ({ page }) => {
  await page.goto("/tracks/not-a-track/lessons/py-funktionen-typen");
  await expect(page.getByRole("heading", { name: "Lektion nicht gefunden" })).toBeVisible();
});
