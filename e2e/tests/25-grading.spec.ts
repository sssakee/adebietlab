// Feature: the AI grades open answers and writes feedback on submit; the teacher monitors and can change it — https://github.com/sssakee/adebietlab/issues/36
import { expect, test } from "@playwright/test";
import { loginStudent, loginTeacher, submitSeededAssignment } from "./helpers";

test("the AI grades on submit, the teacher re-checks and saves a change", async ({ page, browser }) => {
  const student = await (await browser.newContext()).newPage();
  await loginStudent(student, "Айару");
  await submitSeededAssignment(student);

  await loginTeacher(page);
  await page.goto("/mugalim/natizheler");
  // pick the seeded «Қыс» task set (the newest assignment may be another one)
  await page.locator('main a[href*="/mugalim/natizheler?c="]', { hasText: "кейіптеу" }).first().click();
  await page.getByRole("link", { name: "ЖИ тексерді" }).first().click();
  await expect(page.getByText("ЖИ бағасы").first()).toBeVisible();
  await page.getByRole("button", { name: "ЖИ-мен қайта тексеру" }).click();
  await expect(page.getByText("ЖИ жұмысты қайта тексерді")).toBeVisible();
  await page.getByRole("button", { name: "Өзгерісті сақтау" }).click();
  await expect(page.getByText("Баға сақталды")).toBeVisible();
});
