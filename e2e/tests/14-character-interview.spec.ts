// Feature: «Кейіпкермен сұхбат» — the AI answers in character, from the work's content only — https://github.com/sssakee/adebietlab/issues/25
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student asks Abai a question and gets an in-character answer", async ({ page }) => {
  await loginStudent(page, "Сұхбат Тест");
  await page.goto("/oqushy/suhbat");
  await page.locator('a[href="/oqushy/suhbat/abai"]').click();
  await page.waitForURL(/\/oqushy\/suhbat\/abai/);
  await page.fill("#interview-input", "Сен кімсің?");
  await page.press("#interview-input", "Enter");
  // demo mode (AI_MOCK=true) answers with a fixed in-character greeting
  await expect(page.getByText(/Сәлем! Мен —/).first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Жауаптар неге сүйенеді" })).toBeVisible();
});
