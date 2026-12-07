// Feature: «Бәйге» — daily quiz, streak and class rating — https://github.com/sssakee/adebietlab/issues/23
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student answers the daily quiz and sees the result", async ({ page }) => {
  await loginStudent(page, "Бәйге Тест");
  await page.goto("/oqushy/baige");
  await expect(page.getByRole("heading", { name: "Апталық рейтинг" })).toBeVisible();
  await page.locator('main a[href^="/oqushy/baige/"]').first().click();
  await expect(page.getByText("Сұрақ 1 / 5")).toBeVisible();
  for (let i = 1; i <= 5; i++) {
    await expect(page.getByText(`Сұрақ ${i} / 5`)).toBeVisible();
    await page.locator("fieldset label").first().click();
    await page.getByRole("button", { name: i === 5 ? "Нәтижені көру" : "Келесі" }).click();
  }
  await expect(page.getByText(/ашылым жұлдызы|Жаңа жұлдыз жоқ/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Бәйгеге оралу" })).toBeVisible();
});

test("a quiz on one work opens from the list", async ({ page }) => {
  await loginStudent(page, "Бәйге Тест");
  await page.goto("/oqushy/baige/abai-qys");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Викторина");
  await expect(page.getByText(/Сұрақ 1 \/ \d+/)).toBeVisible();
});
