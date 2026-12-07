// Feature: role-based access control (pages, chat API, CSV export) — https://github.com/sssakee/adebietlab/issues/14
import { expect, test } from "@playwright/test";
import { loginStudent, loginTeacher } from "./helpers";

test.describe("Access control", () => {
  test("anonymous visitor is sent to /kiru", async ({ page }) => {
    await page.goto("/oqushy");
    await expect(page).toHaveURL(/\/kiru/);
    await page.goto("/mugalim");
    await expect(page).toHaveURL(/\/kiru/);
  });

  test("student cannot open the teacher panel", async ({ page }) => {
    await loginStudent(page, "Мирас");
    await page.goto("/mugalim/natizheler");
    await expect(page).toHaveURL(/\/oqushy$/);
  });

  test("teacher cannot use the student chat API", async ({ page }) => {
    await loginTeacher(page);
    const r = await page.request.post("/api/chat", { data: { path: "/", messages: [{ role: "user", content: "сәлем" }] } });
    expect(r.status()).toBe(401);
  });

  test("anonymous request to the CSV export gets 401", async ({ request }) => {
    const r = await request.get("/mugalim/natizheler/csv?id=00000000-0000-0000-0000-000000000000");
    expect(r.status()).toBe(401);
  });
});
