import { expect, test } from "@playwright/test";

const shots = "observability-artifacts";

test("dashboard renders application metrics", async ({ page }) => {
  await page.goto("/d/adebietlab-app/adebietlab?orgId=1&from=now-30m&to=now&kiosk");
  await expect(page.getByText("Sign-ins per minute by result")).toBeVisible();
  await page.waitForTimeout(6000); // let every panel query
  await page.screenshot({ path: `${shots}/dashboard.png`, fullPage: true });
});

test("alert rules are listed", async ({ page }) => {
  // anonymous users are Viewers, who may read alert rules
  await page.goto("/alerting/grafana/app-down/view");
  await expect(page.getByText("App health check failing").first()).toBeVisible({ timeout: 20_000 });
  await page.screenshot({ path: `${shots}/alert-app-down.png`, fullPage: true });
  await page.goto("/alerting/list");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: `${shots}/alert-rules.png`, fullPage: true });
});
