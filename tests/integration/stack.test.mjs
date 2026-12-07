// Integration tests: the running Docker Compose stack (app image + PostgreSQL) end to end over HTTP and SQL.
//   docker compose up -d --build && node --test tests/integration/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import postgres from "postgres";

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const DB = process.env.DATABASE_URL ?? "postgres://app:app@localhost:5432/adebietlab";
const get = (path, init) => fetch(BASE + path, { redirect: "manual", ...init });

test("health endpoint reports the database as up", async () => {
  const r = await get("/api/health");
  assert.equal(r.status, 200);
  const body = await r.json();
  assert.equal(body.ok, true);
  assert.equal(body.db, "up");
});

test("demo data was loaded into PostgreSQL on first start", async () => {
  const sql = postgres(DB, { max: 1 });
  try {
    const [{ n }] = await sql`select count(*)::int as n from app.classes where join_code = 'LAB7QA'`;
    assert.equal(n, 1);
    const [{ works }] = await sql`select count(*)::int as works from app.works`;
    assert.ok(works > 10, `expected seeded works, got ${works}`);
  } finally {
    await sql.end();
  }
});

test("sign-in page is served with the static frontend", async () => {
  const r = await get("/kiru");
  assert.equal(r.status, 200);
  const html = await r.text();
  assert.match(html, /Зертханаға кіру/);
  const asset = html.match(/\/_next\/static\/[^"']+\.(?:js|css)/);
  assert.ok(asset, "page links a static asset");
  assert.equal((await get(asset[0])).status, 200);
});

test("public files are served", async () => {
  assert.equal((await get("/robots.txt")).status, 200);
});

test("protected pages redirect anonymous visitors to /kiru", async () => {
  for (const path of ["/oqushy", "/mugalim"]) {
    const r = await get(path);
    assert.ok([302, 303, 307, 308].includes(r.status) || r.status === 200, `${path} → ${r.status}`);
    const where = r.headers.get("location") ?? "";
    if (r.status === 200) assert.match(await r.text(), /\/kiru/);
    else assert.match(where, /\/kiru/);
  }
});

test("chat API refuses anonymous callers", async () => {
  const r = await get("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ path: "/", messages: [{ role: "user", content: "сәлем" }] }) });
  assert.equal(r.status, 401);
});

test("security headers are set", async () => {
  const r = await get("/kiru");
  assert.equal(r.headers.get("x-frame-options"), "DENY");
  assert.equal(r.headers.get("x-content-type-options"), "nosniff");
});
