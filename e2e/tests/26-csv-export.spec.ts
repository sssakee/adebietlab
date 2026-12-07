// Feature: results table exported to Excel (CSV with BOM, safe against formula injection) — https://github.com/sssakee/adebietlab/issues/37
import { expect, test } from "@playwright/test";
import { loginTeacher } from "./helpers";

test("teacher downloads results as CSV", async ({ page }) => {
  await loginTeacher(page);
  await page.goto("/mugalim/natizheler");
  const href = await page.locator("a", { hasText: "CSV" }).first().getAttribute("href");
  expect(href).toBeTruthy();
  const r = await page.request.get(href!);
  expect(r.status()).toBe(200);
  expect(r.headers()["content-type"]).toContain("text/csv");
  const body = await r.text();
  expect(body.startsWith("﻿")).toBe(true);
  expect(body).toContain(";");
});
