// Feature: teacher grades open answers with an AI-suggested score; the teacher's score is final — https://github.com/sssakee/adebietlab/issues/36
import { expect, test } from "@playwright/test";
import { loginStudent, loginTeacher, submitSeededAssignment } from "./helpers";

test("teacher takes the AI suggestion and saves the grade", async ({ page, browser }) => {
  const student = await (await browser.newContext()).newPage();
  await loginStudent(student, "Айару");
  await submitSeededAssignment(student);

  await loginTeacher(page);
  await page.goto("/mugalim/natizheler");
  await page.getByRole("link", { name: "Бағалау" }).first().click();
  await page.getByRole("button", { name: "ЖИ-ден ұсыныс балы" }).click();
  await expect(page.getByText("ЖИ ұсынысы").first()).toBeVisible();
  await page.getByRole("button", { name: "Бағаны сақтау" }).click();
  await expect(page.getByText("Баға сақталды")).toBeVisible();
});
