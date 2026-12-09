// Feature: a dark-mode switch at the top of every page; the choice is kept
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("the top switch turns dark mode on and keeps it after a reload", async ({ page }) => {
  await loginStudent(page, "Түн Тест");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Қараңғы режимге ауысу" }).click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Жарық режимге ауысу" }).click();
  await expect(html).toHaveAttribute("data-theme", "light");
});
