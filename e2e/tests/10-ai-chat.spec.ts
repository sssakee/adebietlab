// Feature: «Сұрағың бар ма?» AI helper — personal-data filter and streamed answer — https://github.com/sssakee/adebietlab/issues/21
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test.describe("AI helper chat", () => {
  test.beforeEach(async ({ page }) => {
    await loginStudent(page, "Чат Тест");
    await page.goto("/oqushy/zertkhana/olen/abai-qys");
    await page.getByRole("button", { name: "Сұрағың бар ма?" }).click();
  });

  test("a phone number is blocked before it reaches the AI", async ({ page }) => {
    await page.fill("#chat-input", "менің нөмірім +7 701 234 56 78");
    await page.press("#chat-input", "Enter");
    await expect(page.locator("[role=alert]", { hasText: "жеке дерек" })).toBeVisible();
  });

  test("a normal question gets a streamed hint", async ({ page }) => {
    await page.fill("#chat-input", "Бұл сөздің мағынасы не?");
    await page.press("#chat-input", "Enter");
    await expect(page.locator("#chat-panel p", { hasText: "түбір" }).first()).toBeVisible();
    await page.keyboard.press("Escape");
  });
});
