// Feature: «Оқиға желісі» — order the events and name each plot element — https://github.com/sssakee/adebietlab/issues/20
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student picks plot elements and gets a checked result", async ({ page }) => {
  await loginStudent(page, "Желі Тест");
  await page.goto("/oqushy/zertkhana/zheli/kozy-korpesh");
  const selects = page.locator("select[id^=el-]");
  expect(await selects.count()).toBeGreaterThan(2);
  for (const s of await selects.all()) await s.selectOption("шешім");
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText("сюжет элементі дұрыс")).toBeVisible();
});
