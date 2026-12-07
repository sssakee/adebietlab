// Feature: teacher sign-in and registration — https://github.com/sssakee/adebietlab/issues/13
import { expect, test } from "@playwright/test";
import { loginTeacher, skipTours, TEACHER } from "./helpers";

test.describe("Teacher sign-in and registration", () => {
  test("wrong password is rejected", async ({ page }) => {
    await page.goto("/kiru");
    await page.fill("#email", TEACHER.email);
    await page.fill("#password", "wrong-password");
    await page.press("#password", "Enter");
    await expect(page.getByText("Пошта немесе құпиясөз қате.")).toBeVisible();
  });

  test("demo teacher signs in to the dashboard", async ({ page }) => {
    await loginTeacher(page);
    await expect(page.getByText("Мұғалім панелі").first()).toBeVisible();
  });

  test("a new teacher registers and lands on «Сыныптарым»", async ({ page }) => {
    await skipTours(page);
    await page.goto("/kiru");
    await page.getByRole("button", { name: "Тіркелу", exact: true }).first().click();
    const form = page.locator("form").filter({ has: page.locator("#password") });
    await form.locator("#name").fill("Тест Мұғалім");
    await page.fill("#email", `e2e-${Date.now()}@example.com`);
    await page.fill("#password", "secret-pass-123");
    await form.getByRole("button", { name: "Тіркелу" }).click();
    await page.waitForURL(/\/mugalim\/synyptar/);
  });

  test("registering an existing e-mail is refused", async ({ page }) => {
    await page.goto("/kiru");
    await page.getByRole("button", { name: "Тіркелу", exact: true }).first().click();
    const form = page.locator("form").filter({ has: page.locator("#password") });
    await form.locator("#name").fill("Тест Мұғалім");
    await page.fill("#email", TEACHER.email);
    await page.fill("#password", "secret-pass-123");
    await form.getByRole("button", { name: "Тіркелу" }).click();
    await expect(page.getByText("Бұл поштамен тіркелген аккаунт бар")).toBeVisible();
  });
});
