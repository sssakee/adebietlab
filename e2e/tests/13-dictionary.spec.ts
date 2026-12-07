// Feature: «Сөздік» — school glossary search and «Менің сөздерім» — https://github.com/sssakee/adebietlab/issues/24
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student finds a word and adds it to their own dictionary", async ({ page }) => {
  await loginStudent(page, "Сөздік Тест");
  await page.goto("/oqushy/sozdik");
  await page.fill("#q", "қырау");
  await page.getByRole("button", { name: "Іздеу" }).click();
  await expect(page.getByRole("heading", { name: "«қырау» бойынша" })).toBeVisible();
  await page.getByRole("region", { name: "«қырау» бойынша" }).getByRole("button", { name: "«қырау» сөзін сөздігіме қосу" }).click();
  const remove = page.getByRole("region", { name: "Менің сөздігім" }).getByRole("button", { name: "«қырау» сөзін сөздігімнен алып тастау" });
  await expect(remove).toBeVisible();
  await remove.click();
  await expect(remove).toHaveCount(0);
});

test("the school glossary is listed", async ({ page }) => {
  await loginStudent(page, "Сөздік Тест");
  await page.goto("/oqushy/sozdik");
  await expect(page.getByRole("heading", { name: "Мектеп сөздігі" })).toBeVisible();
});
