// Feature: «Егер...» тәжірибесі — prediction, evidence, self-check, classmates' predictions — https://github.com/sssakee/adebietlab/issues/19
import { expect, test } from "@playwright/test";
import { loginStudent } from "./helpers";

test.describe("«Егер...» experiment", () => {
  test.beforeEach(async ({ page }) => {
    await loginStudent(page, "Егер Тест");
    await page.goto("/oqushy/zertkhana/karta/kozy-korpesh#egerde");
  });

  test("a too short prediction is refused", async ({ page }) => {
    // bypass the browser's minlength so the server rule is what gets tested
    await page.locator("#prediction").evaluate((el) => el.removeAttribute("minlength"));
    await page.fill("#prediction", "Қысқа");
    await page.getByRole("button", { name: /Мұғалім мен сыныпқа жіберу|Болжамды жаңарту/ }).click();
    await expect(page.getByText("Болжамды толығырақ жаз")).toBeVisible();
  });

  test("prediction is saved and classmates' predictions are listed", async ({ page }) => {
    await page.fill("#prediction", "Егер Қарабай уәдесінде тұрса, Қозы мен Баян ерте қосылар еді.");
    await page.fill("#ev", "Қарабай көшіп кеткен эпизод");
    await page.locator("#egerde input[type=checkbox]").first().check();
    await page.getByRole("button", { name: /Мұғалім мен сыныпқа жіберу|Болжамды жаңарту/ }).click();
    await expect(page.getByText("Болжамың сақталды")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Сыныптастар болжамы" })).toBeVisible();
  });
});
