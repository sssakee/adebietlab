import { expect, type Page } from "@playwright/test";

/** Demo data from scripts/seed.ts. */
export const CLASS_CODE = "LAB7QA";
export const TEACHER = { email: "demo@adebietlab.kz", password: "demo1234" };

/** Mark the first-visit tours as seen, so they do not cover the page. */
export async function skipTours(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("al_tour_student", "1");
    localStorage.setItem("al_tour_teacher", "1");
  });
}

/** Signs a student in (the first sign-in with a new name creates the account). */
export async function loginStudent(page: Page, name: string, pin = "1234", code = CLASS_CODE, tours = false) {
  if (!tours) await skipTours(page);
  await page.goto("/kiru");
  await page.fill("#code", code);
  await page.fill("#name", name);
  await page.fill("#pin", pin);
  await page.getByRole("button", { name: "Зертханаға кіру" }).click();
  await page.waitForURL(/\/oqushy/);
}

export async function loginTeacher(page: Page) {
  await skipTours(page);
  await page.goto("/kiru");
  await page.fill("#email", TEACHER.email);
  await page.fill("#password", TEACHER.password);
  await page.press("#password", "Enter");
  await page.waitForURL(/\/mugalim/);
}

/** Opens the seeded «Қыс» task set and submits it: closed answers are graded at once. */
export async function submitSeededAssignment(page: Page) {
  await page.goto("/oqushy/tapsyrmalar");
  await page.locator("main a", { hasText: "кейіптеу" }).first().click();
  await page.waitForURL(/\/oqushy\/tapsyrmalar\/.+/);
  if (await page.locator("h2", { hasText: "Нәтижем" }).count()) return; // already submitted (a retried test)
  await page.locator("input[type=text][name^=t_], input:not([type])[name^=t_]").first().fill("сақалды");
  await page.locator("input[type=radio][name^=t_]").nth(1).check();
  const selects = page.locator("select[name^=t_]");
  const n = await selects.count();
  // The demo generator shows the order reversed, so option i belongs at position n - i.
  for (let i = 0; i < n; i++) await selects.nth(i).selectOption(String(n - i));
  for (const ta of await page.locator("textarea[name^=t_]").all())
    await ta.fill("Абай қысты ақ сақалды қарт адамға теңеп, кейіптеу тәсілін қолданады. Мысалы, «ақ киімді, денелі, ақ сақалды» деген жолдар. Бұл бейне қыстың суық әрі қатал екенін көрсетеді.");
  await page.getByRole("button", { name: "Тапсыру", exact: true }).click();
  await expect(page.locator("h2", { hasText: "Нәтижем" })).toBeVisible();
}
