import { after, before, beforeEach, describe, it } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ALLOWED_ORIGIN, createExpressApp } from "./express-app.ts";

describe("DCIT 323 Lab 5 Express API", () => {
  let tempDir = "";
  let expensesFile = "";
  let budgetsFile = "";
  let server: Server;
  let baseUrl = "";

  before(async () => {
    tempDir = await mkdtemp(join(tmpdir(), "dcit323-lab5-"));
    expensesFile = join(tempDir, "expenses.json");
    budgetsFile = join(tempDir, "budgets.json");

    const app = createExpressApp({ expensesFile, budgetsFile });
    await new Promise<void>((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        if (typeof addr === "object" && addr !== null) {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  beforeEach(async () => {
    await writeFile(expensesFile, "[]\n", "utf8");
    await writeFile(budgetsFile, "[]\n", "utf8");
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
    }
  });

  it("1. GET /health returns 200 and { ok: true } with CORS header", async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
    const body = await res.json();
    assert.deepEqual(body, { ok: true });
  });

  it("2. GET /expenses initially returns 200 and an empty array", async () => {
    const res = await fetch(`${baseUrl}/expenses`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.deepEqual(body, []);
  });

  it("3. POST /expenses creates an expense and returns 201", async () => {
    const res = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        amount: 25.5,
        category: "food",
        note: "Lunch on campus",
        date: "2026-12-14",
      }),
    });
    assert.equal(res.status, 201);
    const created = await res.json();
    assert.equal(created.id, 1);
    assert.equal(created.amount, 25.5);
    assert.equal(created.category, "food");
    assert.equal(created.note, "Lunch on campus");
    assert.equal(created.date, "2026-12-14");
  });

  it("4. POST /expenses rejects invalid body with 400", async () => {
    const res = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: -10, category: "food", date: "2026-12-14" }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(typeof body.error, "string");
  });

  it("5. GET /expenses/:id returns matching expense or 404 when missing", async () => {
    const createRes = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 12, category: "transport", date: "2026-12-14" }),
    });
    const created = await createRes.json();

    const okRes = await fetch(`${baseUrl}/expenses/${created.id}`);
    assert.equal(okRes.status, 200);
    assert.deepEqual(await okRes.json(), created);

    const missingRes = await fetch(`${baseUrl}/expenses/999`);
    assert.equal(missingRes.status, 404);
  });

  it("6. PATCH /expenses/:id updates an existing expense and returns 200", async () => {
    const createRes = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 15, category: "food", note: "Snack", date: "2026-12-14" }),
    });
    const created = await createRes.json();

    const patchRes = await fetch(`${baseUrl}/expenses/${created.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 18.75, note: "Updated snack" }),
    });
    assert.equal(patchRes.status, 200);
    const updated = await patchRes.json();
    assert.equal(updated.amount, 18.75);
    assert.equal(updated.note, "Updated snack");
  });

  it("7. DELETE /expenses/:id removes expense and returns 204", async () => {
    const createRes = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 10, category: "other", date: "2026-12-14" }),
    });
    const created = await createRes.json();

    const delRes = await fetch(`${baseUrl}/expenses/${created.id}`, { method: "DELETE" });
    assert.equal(delRes.status, 204);

    const afterRes = await fetch(`${baseUrl}/expenses/${created.id}`);
    assert.equal(afterRes.status, 404);
  });

  it("8. GET /summary returns count and total, and validates month query", async () => {
    await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 20, category: "food", date: "2026-12-10" }),
    });
    await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 30.25, category: "transport", date: "2026-12-12" }),
    });

    const summaryRes = await fetch(`${baseUrl}/summary?month=2026-12`);
    assert.equal(summaryRes.status, 200);
    assert.deepEqual(await summaryRes.json(), { count: 2, total: 50.25 });

    const badMonthRes = await fetch(`${baseUrl}/summary?month=bad-month`);
    assert.equal(badMonthRes.status, 400);
  });

  it("9. PUT /budgets/:category sets a budget and returns 200", async () => {
    const res = await fetch(`${baseUrl}/budgets/food`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 300 }),
    });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { category: "food", limit: 300 });
  });

  it("10. GET /budgets and GET /budgets/:category return saved budgets", async () => {
    await fetch(`${baseUrl}/budgets/food`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 250 }),
    });

    const allRes = await fetch(`${baseUrl}/budgets`);
    assert.equal(allRes.status, 200);
    assert.deepEqual(await allRes.json(), [{ category: "food", limit: 250 }]);

    const oneRes = await fetch(`${baseUrl}/budgets/food`);
    assert.equal(oneRes.status, 200);
    assert.deepEqual(await oneRes.json(), { category: "food", limit: 250 });
  });

  it("11. DELETE /budgets/:category removes a budget and returns 204", async () => {
    await fetch(`${baseUrl}/budgets/transport`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 150 }),
    });

    const delRes = await fetch(`${baseUrl}/budgets/transport`, { method: "DELETE" });
    assert.equal(delRes.status, 204);

    const getRes = await fetch(`${baseUrl}/budgets/transport`);
    assert.equal(getRes.status, 404);
  });

  it("12. GET /budgets/status computes spent, remaining, and overBudget for month", async () => {
    await fetch(`${baseUrl}/budgets/food`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ limit: 100 }),
    });
    await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: 120, category: "food", date: "2026-12-14" }),
    });

    const res = await fetch(`${baseUrl}/budgets/status?month=2026-12`);
    assert.equal(res.status, 200);
    const statuses = await res.json();
    const foodStatus = statuses.find((s: { category: string }) => s.category === "food");
    assert.deepEqual(foodStatus, {
      category: "food",
      limit: 100,
      spent: 120,
      remaining: -20,
      overBudget: true,
    });
  });

  it("13. Returns 400 on malformed JSON, 405 on disallowed method, and 404 on unknown route", async () => {
    const badJsonRes = await fetch(`${baseUrl}/expenses`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJsonRes.status, 400);

    const methodRes = await fetch(`${baseUrl}/health`, { method: "DELETE" });
    assert.equal(methodRes.status, 405);

    const notFoundRes = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
  });
});
