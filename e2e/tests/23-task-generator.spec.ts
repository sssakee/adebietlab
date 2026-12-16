// Feature: teacher material + method → AI task set → review → approve → assign to a class — https://github.com/sssakee/adebietlab/issues/34
import { expect, test } from "@playwright/test";
import { loginTeacher } from "./helpers";

const MATERIAL =
  "Ыбырай Алтынсарин балаларды оқуға шақырады. Ақын білімнің пайдасын түсіндіреді. Өлеңде оқу — болашақтың кілті деген ой бар. Балалар ынталы болса, көп нәрсе үйренеді.";

test("teacher generates, approves and assigns a task set", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/zhasau");
  await page.fill("#text", MATERIAL);
  await page.fill("#title", "E2E жинағы");
  await page.getByRole("button", { name: "Тапсырма жасау" }).last().click();
  await page.waitForURL(/\/mugalim\/bank\//, { timeout: 45_000 });
  await expect(page.locator("h1")).toContainText("E2E жинағы");
  expect(await page.locator("ol > li").count()).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Бекіту" }).click();
  await expect(page.getByRole("heading", { name: "Сыныпқа беру" })).toBeVisible();
  await page.getByRole("button", { name: "Сыныпқа жіберу" }).click();
  await page.waitForURL(/\/mugalim\/natizheler/);
});

test("teacher generates an inclusive БЖБ", async ({ page }) => {
  await loginTeacher(page);
  // БЖБ has its own page, listed under «Тапсырма жасау» in the menu
  await page.goto("/mugalim/zhasau");
  await page.getByRole("link", { name: /БЖБ/ }).first().click();
  await page.waitForURL(/\/mugalim\/zhasau\/bzhb/);
  await page.fill("#text", MATERIAL);
  await page.fill("#title", "E2E БЖБ");
  await page.getByLabel("Инклюзивті нұсқа").check();
  await page.getByRole("button", { name: "БЖБ жасау" }).click();
  await page.waitForURL(/\/mugalim\/bank\//, { timeout: 45_000 });
  await expect(page.getByText("Бөлім бойынша жиынтық бағалау (БЖБ)")).toBeVisible();
  await expect(page.getByText("Инклюзивті нұсқа", { exact: true })).toBeVisible();
  // the answer key sits under each task, and both sheets download as Word
  await expect(page.getByText("Дұрыс жауап:").first()).toBeVisible();
  for (const v of ["oqushy", "mugalim"]) {
    const r = await page.request.get(`${page.url().split("?")[0]}/zhukteu?f=docx&v=${v}`);
    expect(r.status()).toBe(200);
    expect(r.headers()["content-type"]).toContain("wordprocessingml");
  }
});

test("no material: a clear message, not a database error", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/zhasau");
  await page.fill("#title", "Тақырыбы ғана");
  await page.getByRole("button", { name: "Тапсырма жасау" }).last().click();
  await expect(page.getByRole("alert").filter({ hasText: "Материал берілмеді" })).toBeVisible();
  await expect(page.getByText("Күтпеген қате")).toHaveCount(0);
});

test("a title that names a library work takes that work as material", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/zhasau");
  await page.fill("#title", 'Абай "Қыс"');
  await page.getByRole("button", { name: "Тапсырма жасау" }).last().click();
  await page.waitForURL(/\/mugalim\/bank\//, { timeout: 45_000 });
  await expect(page.getByText("кітапханадағы Абай Құнанбайұлы, «Қыс» алынды")).toBeVisible();
});
