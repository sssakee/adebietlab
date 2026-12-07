// Feature: class analytics — hardest works, skills and tasks, students who need attention — https://github.com/sssakee/adebietlab/issues/38
import { expect, test } from "@playwright/test";
import { loginTeacher } from "./helpers";

test("teacher sees class analytics", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/analitika");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Сынып аналитикасы");
  await expect(page.getByRole("heading", { name: "Қай шығарма қиын" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Қай дағды қиын" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Оқушылар" })).toBeVisible();
  await expect(page.locator("table", { hasText: "Айару" })).toBeVisible();
});
