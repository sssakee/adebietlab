// Feature: works library — search, filters, work page — https://github.com/sssakee/adebietlab/issues/16
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test.describe("Works library", () => {
  test.beforeEach(async ({ page }) => loginStudent(page, "Кітапхана Тест"));

  test("search by author finds «Қыс»", async ({ page }) => {
    await page.goto("/oqushy/shygarmalar");
    await page.fill("#lq", "Абай");
    await page.getByRole("button", { name: "Сүзу" }).click();
    await expect(page.locator("main li", { hasText: "«Қыс»" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Сүзгіні тазалау" })).toBeVisible();
  });

  test("a search with no match says so", async ({ page }) => {
    await page.goto("/oqushy/shygarmalar?q=zzzzzz");
    await expect(page.getByText("Ештеңе табылмады")).toBeVisible();
  });

  test("grade filter keeps only that grade", async ({ page }) => {
    await page.goto("/oqushy/shygarmalar");
    await page.selectOption("#lg", "7");
    await page.getByRole("button", { name: "Сүзу" }).click();
    await expect(page).toHaveURL(/grade=7/);
    const tags = page.locator("main li .tag", { hasText: "-сынып" });
    expect(await tags.count()).toBeGreaterThan(0);
    for (const t of await tags.all()) await expect(t).toContainText("7");
  });

  test("work page opens from the list", async ({ page }) => {
    await page.goto("/oqushy/shygarmalar?q=Қыс");
    await page.locator("main a", { hasText: "«Қыс»" }).first().click();
    await expect(page).toHaveURL(/\/oqushy\/shygarmalar\/abai-qys/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Қыс");
  });
});
