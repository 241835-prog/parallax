const { test, expect } = require("@playwright/test");
async function login(page, role, id) {
  await page.goto(process.env.BASE_URL || "http://127.0.0.1:3000", {
    waitUntil: "domcontentloaded",
  });
  await page.getByRole("combobox", { name: "Desk" }).selectOption(role);
  await page
    .getByLabel("Access phrase")
    .fill(process.env[role.toUpperCase() + "_PASSWORD"] || role + "-local");
  await page.getByLabel("Show identifier", { exact: true }).fill(id);
  await page.getByRole("button", { name: "Enter studio" }).click();
  await expect(page.getByRole("heading", { name: "The Twins" })).toBeVisible();
}
test("director opens, recommends, queues", async ({ page }) => {
  await login(page, "director", "browser-director-" + Date.now());
  await page.getByRole("button", { name: "Open certified show" }).click();
  await page.getByRole("button", { name: "Recommend", exact: true }).click();
  await expect(page.getByText(/Preferred pair/)).toBeVisible();
  await page.getByRole("button", { name: "Queue instruction" }).click();
  await expect(page.getByText(/Pending target:/)).toBeVisible();
});
test("operator records a permitted stall and director observes", async ({
  browser,
}) => {
  const id = "browser-stall-" + Date.now(),
    d = await browser.newPage(),
    o = await browser.newPage();
  await login(d, "director", id);
  await d.getByRole("button", { name: "Open certified show" }).click();
  await d.getByRole("button", { name: "Recommend", exact: true }).click();
  await expect(d.getByText(/Preferred pair/)).toBeVisible();
  await d.getByRole("button", { name: "Queue instruction" }).click();
  await login(o, "operator", id);
  await o.getByRole("button", { name: "Stall A", exact: true }).click();
  await expect(d.getByText("Used", { exact: true })).toBeVisible({
    timeout: 10000,
  });
  await d.close();
  await o.close();
});
test("critic pins historical journal and navigates lighting", async ({
  page,
}) => {
  const id = "browser-critic-" + Date.now();
  await login(page, "critic", id);
  await page.getByRole("link", { name: "Journal" }).click();
  await expect(
    page.getByRole("heading", { name: "Historical decisions" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "0", exact: true }).click();
  await expect(page).toHaveURL(/at=0/);
  await page.getByRole("link", { name: "Lighting lab" }).click();
  await page.getByRole("button", { name: "Caretaker experiment" }).click();
  await expect(
    page.getByRole("heading", { name: "Two exposures: opening & next" }),
  ).toBeVisible();
  await page.screenshot({
    path: "test-results/critic-lighting.png",
    fullPage: true,
  });
});
