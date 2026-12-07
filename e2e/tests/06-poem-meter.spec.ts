// Feature: «Өлең өлшегіш» — syllables, meter and rhyme check (rule-based, no AI) — https://github.com/sssakee/adebietlab/issues/17
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student counts syllables and checks meter + rhyme of «Қыс»", async ({ page }) => {
  await loginStudent(page, "Өлең Тест");
  await page.goto("/oqushy/zertkhana/olen/abai-qys");
  await page.getByText("Буындарды көрсету").click();
  await expect(page.getByText("11 буын").first()).toBeVisible();
  await page.getByText("11 буынды (қара өлең өлшемі)").click();
  await page.locator("label", { hasText: "а-а-б-а" }).click();
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText("Өлшемі дұрыс анықталды")).toBeVisible();
  await expect(page.getByText("Ұйқас түрі дұрыс")).toBeVisible();
});

test("a wrong rhyme answer is marked as wrong", async ({ page }) => {
  await loginStudent(page, "Өлең Тест Екі");
  await page.goto("/oqushy/zertkhana/olen/abai-qys");
  await page.getByText("11 буынды (қара өлең өлшемі)").click();
  await page.locator("label", { hasText: "а-б-а-б" }).first().click();
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText("Ұйқас түрі басқа")).toBeVisible();
});
