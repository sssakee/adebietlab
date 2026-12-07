// Feature: teacher opens a class, the system gives a 6-character code, a student joins with it — https://github.com/sssakee/adebietlab/issues/33
import { expect, test } from "@playwright/test";
import { loginStudent, loginTeacher } from "./helpers";

test("teacher opens a class and a student joins it with the code", async ({ page, browser }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/synyptar");
  const name = `9 «Б» ${Date.now() % 10000}`;
  await page.fill("#cn", name);
  await page.selectOption("#cg", "9");
  await page.getByRole("button", { name: "Сынып ашу" }).click();
  const status = page.locator("p[role=status]", { hasText: "сыныбы ашылды" });
  await expect(status).toBeVisible();
  const code = (await status.textContent())!.match(/([A-Z0-9]{6})\s*$/)![1];
  await expect(page.getByRole("heading", { name })).toBeVisible();

  const student = await (await browser.newContext()).newPage();
  await loginStudent(student, "Жаңа Сынып Оқушысы", "1234", code);
  await expect(student.getByText(name).first()).toBeVisible();
});

test("class without a name is refused by the browser", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/synyptar");
  await page.getByRole("button", { name: "Сынып ашу" }).click();
  expect(await page.locator("#cn").evaluate((el: HTMLInputElement) => el.validity.valueMissing)).toBe(true);
});
