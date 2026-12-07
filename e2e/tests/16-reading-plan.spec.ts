// Feature: personal reading plan built from the student's weak skills — https://github.com/sssakee/adebietlab/issues/27
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test("student builds a reading plan on the home page", async ({ page }) => {
  await loginStudent(page, "Жоспар Тест");
  const plan = page.locator("section", { has: page.getByRole("heading", { name: "Жеке оқу жоспары" }) });
  await plan.getByRole("button", { name: /Жоспар құру|Жоспарды жаңарту/ }).click();
  await expect(plan.getByText(/нәтижеңе қарап/)).toBeVisible();
  await expect(plan.getByText("Жоспар күніне бір рет жаңарады.")).toBeVisible();
});
