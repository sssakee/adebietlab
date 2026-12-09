// Feature: student completes a teacher's assignment; the AI grades it at once — https://github.com/sssakee/adebietlab/issues/22
import { expect, test } from "@playwright/test";
import { loginStudent, submitSeededAssignment } from "./helpers";

test("student submits the «Қыс» task set and sees the score", async ({ page }) => {
  await loginStudent(page, "Мирас");
  await expect(page.getByText("Мұғалім тапсырмасы").first()).toBeVisible();
  await submitSeededAssignment(page);
  await expect(page.locator("h2", { hasText: "Нәтижем" }).locator("+ span")).toHaveText(/\d/);
  // the AI checked the open answer at once and wrote a comment
  await expect(page.getByText("ЖИ пікірі:")).toBeVisible();
  await expect(page.getByText("Мұғалім тексеріп жатыр")).toHaveCount(0);
});
