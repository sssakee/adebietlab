// Feature: «Цитата карточкасы» — a verified quote drawn on a picture to download or share — https://github.com/sssakee/adebietlab/issues/29
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student downloads a quote card as PNG", async ({ page }) => {
  await loginStudent(page, "Цитата Тест");
  await page.goto("/oqushy/kartochka");
  await expect(page.locator("canvas[role=img]")).toBeVisible();
  await page.fill("#own-quote", "Маған ұнаған жол");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Жүктеп алу" }).click()]);
  expect(download.suggestedFilename()).toBe("adebietlab-quote.png");
});
