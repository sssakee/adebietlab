// Feature: «Әдебиет тарихы» — timeline of eras with the library's works — https://github.com/sssakee/adebietlab/issues/31
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("history timeline opens an era and links to a work", async ({ page }) => {
  await loginStudent(page, "Тарих Тест");
  await page.goto("/oqushy/tarih");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Әдебиет тарихы");
  const era = page.locator("details").first();
  await era.locator("summary").click();
  await era.locator('a[href^="/oqushy/shygarmalar/"]').first().click();
  await expect(page).toHaveURL(/\/oqushy\/shygarmalar\/[a-z0-9-]+$/);
});
