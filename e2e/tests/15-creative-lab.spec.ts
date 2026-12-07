// Feature: «Шығармашылық зертхана» — write a new ending, get AI feedback, teacher grades later — https://github.com/sssakee/adebietlab/issues/26
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

const TEXT =
  "Қарабай уәдесінде тұрып, көшпей қалды. Қозы мен Баян ерте қосылып, екі ауыл бірге той жасады. Қодар болса өз қателігін түсініп, ауылдан алысқа кетті. Ел оларды ұзақ уақыт әнге қосып айтып жүрді.";

test("student saves a new ending and asks for AI feedback", async ({ page }) => {
  await loginStudent(page, "Шығармашылық Тест");
  await page.goto("/oqushy/shygarmashylyq");
  await page.locator('main a[href="/oqushy/shygarmashylyq/kozy-korpesh"]').first().click();
  await page.fill("#soni-text", TEXT);
  await expect(page.getByText(/Сөз саны: \d+ \/ 20/).first()).toBeVisible();
  const form = page.locator("form").filter({ has: page.locator("#soni-text") });
  await form.getByRole("button", { name: "Сақтау" }).click();
  await expect(form.getByRole("status")).toContainText("Сақталды");
  await page.getByRole("button", { name: "ЖИ пікірін алу" }).first().click();
  await expect(page.getByText("ЖИ пікірі · ұсыныс").first()).toBeVisible();
});

test("fewer than 20 words cannot be saved", async ({ page }) => {
  await loginStudent(page, "Шығармашылық Тест Екі");
  await page.goto("/oqushy/shygarmashylyq/kozy-korpesh");
  await page.fill("#soni-text", "Тым қысқа мәтін");
  const form = page.locator("form").filter({ has: page.locator("#soni-text") });
  await expect(form.getByRole("button", { name: "Сақтау" })).toBeDisabled();
});
