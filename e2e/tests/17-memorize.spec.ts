// Feature: «Жаттау режимі» — words are hidden level by level, the student types them back — https://github.com/sssakee/adebietlab/issues/28
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

const WORDS = ["Қыс", "келді", "ақ", "қар", "жауды", "далаға", "сықырлап", "аяз", "тұрды"];

test("student memorises their own text through a level", async ({ page }) => {
  await loginStudent(page, "Жаттау Тест");
  await page.goto("/oqushy/zhattau");
  await page.getByText("Өз мәтінімді қоямын").click();
  await page.fill("#own", WORDS.join(" "));
  await page.getByRole("button", { name: "Жасыруды бастау" }).click();
  const blanks = page.locator('input[aria-label$="-сөз"]');
  expect(await blanks.count()).toBeGreaterThan(0);
  for (const b of await blanks.all()) {
    const n = Number((await b.getAttribute("aria-label"))!.split("-")[0]);
    await b.fill(WORDS[n - 1]);
  }
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText("Бәрі дұрыс! Келесі деңгейге өт.")).toBeVisible();
});

test("wrong words are counted", async ({ page }) => {
  await loginStudent(page, "Жаттау Тест");
  await page.goto("/oqushy/zhattau");
  await page.getByText("Өз мәтінімді қоямын").click();
  await page.fill("#own", WORDS.join(" "));
  await page.getByRole("button", { name: "Жасыруды бастау" }).click();
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText(/Дұрыс: 0 \/ \d+/)).toBeVisible();
  await page.getByRole("button", { name: "Жауабын көру" }).click();
});
