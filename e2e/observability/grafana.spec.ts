import { expect, test } from "@playwright/test";

const shots = "observability-artifacts";

test("dashboard renders application metrics", async ({ page }) => {
  await page.goto("/d/adebietlab-app/adebietlab?orgId=1&from=now-30m&to=now&kiosk");
  await expect(page.getByText("Sign-ins per minute by result")).toBeVisible();
  await page.waitForTimeout(6000); // let every panel query
  await page.screenshot({ path: `${shots}/dashboard.png`, fullPage: true });
});

test("alert rules are listed", async ({ page }) => {
  await page.goto("/login");
  await page.fill('input[name="user"]', "admin");
  await page.fill('input[name="password"]', process.env.GRAFANA_ADMIN_PASSWORD ?? "admin");
  await page.click('button[type="submit"]');
  await page.goto("/alerting/list?view=list");
  await expect(page.getByText("App health check failing").first()).toBeVisible();
  await page.screenshot({ path: `${shots}/alert-rules.png`, fullPage: true });
});
