// Feature: «Кейіпкер картасы» — link characters with evidence, compared with the reference map — https://github.com/sssakee/adebietlab/issues/18
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student adds and removes a character link", async ({ page }) => {
  await loginStudent(page, "Карта Тест");
  await page.goto("/oqushy/zertkhana/karta/kozy-korpesh");
  await expect(page.getByRole("heading", { name: "Кейіпкер картасы" })).toBeVisible();
  await page.fill("#evidence", "Екі бай балаларын туылмай тұрып атастырады");
  await page.getByRole("button", { name: "Байланысты сақтау" }).click();
  const mine = page.locator("section#map li", { has: page.getByRole("button", { name: /байланысын өшіру/ }) });
  await expect(mine).toHaveCount(1);
  await expect(mine.first()).toContainText(/✓|эталонда жоқ/);
  await mine.first().getByRole("button", { name: /байланысын өшіру/ }).click();
  await expect(mine).toHaveCount(0);
});
