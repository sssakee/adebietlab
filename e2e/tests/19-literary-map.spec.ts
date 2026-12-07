// Feature: «Әдеби карта» — where authors were born and where monuments stand — https://github.com/sssakee/adebietlab/issues/30
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("literary map lists places and links to works", async ({ page }) => {
  await loginStudent(page, "Карта Әдеби Тест");
  await page.goto("/oqushy/adebi-karta");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Әдеби карта");
  await expect(page.getByRole("heading", { name: "Қазақстаннан тыс туғандар" })).toBeVisible();
  await page.locator('main a[href^="/oqushy/shygarmalar/"]').first().click();
  await expect(page).toHaveURL(/\/oqushy\/shygarmalar\/[a-z0-9-]+$/);
});
