// Feature: student sign-in with class code + name + 4-digit PIN — https://github.com/sssakee/adebietlab/issues/12
import { expect, test } from "@playwright/test";
import { CLASS_CODE, loginStudent, skipTours } from "./helpers";

test.describe("Student sign-in", () => {
  test("wrong PIN is rejected and the form keeps the code and name", async ({ page }) => {
    await page.goto("/kiru");
    await page.fill("#code", CLASS_CODE);
    await page.fill("#name", "Айару");
    await page.fill("#pin", "0000");
    await page.getByRole("button", { name: "Зертханаға кіру" }).click();
    await expect(page.getByRole("region", { name: "Оқушы" }).getByRole("alert")).toContainText("PIN");
    await expect(page.locator("#code")).toHaveValue(CLASS_CODE);
    await expect(page.locator("#name")).toHaveValue("Айару");
  });

  test("unknown class code is rejected", async ({ page }) => {
    await page.goto("/kiru");
    await page.fill("#code", "ZZZZZ9");
    await page.fill("#name", "Әлия");
    await page.fill("#pin", "1234");
    await page.getByRole("button", { name: "Зертханаға кіру" }).click();
    await expect(page.getByRole("region", { name: "Оқушы" }).getByRole("alert")).toContainText("сынып коды табылмады");
  });

  test("seeded student signs in and signs out", async ({ page }) => {
    await loginStudent(page, "Айару");
    await expect(page.getByText("7 «Ә»").first()).toBeVisible();
    await page.getByRole("button", { name: /Шығу/ }).first().click();
    await page.waitForURL(/\/kiru/);
  });

  test("a new name joins the class and gets an account", async ({ page }) => {
    await loginStudent(page, `Жаңа оқушы ${Date.now() % 100000}`, "4321");
    await expect(page).toHaveURL(/\/oqushy$/);
  });

  test("five wrong PINs lock only that student", async ({ page }) => {
    await skipTours(page);
    await page.goto("/kiru");
    await page.fill("#code", CLASS_CODE);
    const attempt = async (pin: string) => {
      await page.fill("#name", "Дана");
      await page.fill("#pin", pin);
      await Promise.all([
        page.waitForResponse((r) => r.request().method() === "POST"),
        page.getByRole("button", { name: "Зертханаға кіру" }).click(),
      ]);
    };
    for (let i = 0; i < 5; i++) await attempt("0000");
    await attempt("1234"); // the right PIN no longer helps
    await expect(page.getByText("Тым көп қате әрекет")).toBeVisible();
    // another student of the same class still gets in
    await page.fill("#name", "Мирас");
    await page.fill("#pin", "1234");
    await page.getByRole("button", { name: "Зертханаға кіру" }).click();
    await page.waitForURL(/\/oqushy/);
  });
});
