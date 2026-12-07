// Feature: student completes a teacher's assignment; closed questions are graded at once — https://github.com/sssakee/adebietlab/issues/22
import { expect, test } from "@playwright/test";
import { loginStudent, submitSeededAssignment } from "./helpers";

test("student submits the «Қыс» task set and sees the score", async ({ page }) => {
  await loginStudent(page, "Мирас");
  await expect(page.getByText("Мұғалім тапсырмасы").first()).toBeVisible();
  await submitSeededAssignment(page);
  await expect(page.locator("h2", { hasText: "Нәтижем" }).locator("+ span")).toHaveText(/\d/);
});
