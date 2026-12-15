// Feature: points («ашылым»), levels and badges — https://github.com/sssakee/adebietlab/issues/32
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("a lab discovery adds points on «Жетістіктер»", async ({ page }) => {
  await loginStudent(page, `Жетістік ${Date.now() % 100000}`);
  await page.goto("/oqushy/zhetistikter");
  await expect(page.getByRole("heading", { name: "Белгілер", exact: true })).toBeVisible();
  const points = page.locator("main span.num").first();
  await expect(points).toHaveText("0");

  await page.goto("/oqushy/zertkhana/olen/abai-qys");
  await page.getByText("11 буынды (қара өлең өлшемі)").click();
  await page.locator("label", { hasText: "а-а-б-а" }).click();
  await page.getByRole("button", { name: "Тексеру" }).click();
  await expect(page.getByText("Ұйқас түрі дұрыс")).toBeVisible();

  await page.goto("/oqushy/zhetistikter");
  await expect(points).not.toHaveText("0");
  await expect(page.getByRole("heading", { name: "Менің ашылымдарым" })).toBeVisible();
});
