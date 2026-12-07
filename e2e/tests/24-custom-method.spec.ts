// Feature: teacher adds their own teaching method, which the generator can use — https://github.com/sssakee/adebietlab/issues/35
import { expect, test } from "@playwright/test";
import { loginTeacher } from "./helpers";

test("teacher adds a custom method", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/zhasau");
  await page.getByText("+ Өз әдісімді қосу").click();
  await page.fill("#mn", "Үш сұрақ E2E");
  await page.fill("#md", "Не, неге, қалай сұрақтарына жауап береді");
  await page.getByRole("button", { name: "Әдісті сақтау" }).click();
  await expect(page.getByText("Әдіс қосылды")).toBeVisible();
  await expect(page.getByText("Үш сұрақ E2E").first()).toBeVisible();
  await expect(page.getByText("өз әдісім").first()).toBeVisible();
});
