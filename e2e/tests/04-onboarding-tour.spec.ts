// Feature: first-visit onboarding tour — https://github.com/sssakee/adebietlab/issues/15
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("tour shows once, steps with the keyboard and stays closed after reload", async ({ page }) => {
  await loginStudent(page, `Тур ${Date.now() % 100000}`, "1234", undefined, true);
  await expect(page.locator("#tour-title")).toContainText("Қырантай");
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#tour-title")).toContainText("Шығармалар");
  await page.getByRole("button", { name: "Өткізу" }).click();
  await expect(page.locator("#tour-title")).toHaveCount(0);
  await page.reload();
  await page.waitForTimeout(500);
  await expect(page.locator("#tour-title")).toHaveCount(0);
});
