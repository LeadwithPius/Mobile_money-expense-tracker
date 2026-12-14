import { test, expect, beforeAll, afterAll } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const dir = mkdtempSync(join(tmpdir(), "expense-"));
process.env.EXPENSE_DATA_DIR = dir;

const { createApp } = await import("../server/app.js");

const msg = (merchant, id, time = "09:40:03") =>
  `Y’ello. Payment of ZMW 20.00 to ${merchant} successful at 2026-10-08 ${time}.` +
  ` Your new balance: 10.00 ZMW. Financial Transaction ID: ${id}.`;

let server, base;
const aiCalls = [];

beforeAll(async () => {
  const fetchImpl = async (url, init) => {
    aiCalls.push(JSON.parse(init.body));
    return {
      ok: true,
      json: async () => ({
        content: [{ type: "tool_use", input: { results: [
          { id: 0, category: "Food & Dining", confidence: 0.9 }
        ] } }]
      })
    };
  };
  server = createApp({ ai: { apiKey: "test", fetchImpl } });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => {
  server.close();
  rmSync(dir, { recursive: true, force: true });
});

const call = async (path, options) => {
  const res = await fetch(base + path, options);
  return { status: res.status, body: await res.json() };
};
const post = (path, body) =>
  call(path, { method: "POST", body: JSON.stringify(body) });
const patch = (path, body) =>
  call(path, { method: "PATCH", body: JSON.stringify(body) });

test("health reports AI availability", async () => {
  expect((await call("/api/health")).body).toEqual({ ok: true, aiEnabled: true });
});

test("import: rules first, AI for the rest, duplicates and bad lines reported", async () => {
  const text = [
    msg("SHOPRITE", "1001"),
    msg("MAMA PUT 0971234567", "1002"),
    msg("MAMA PUT 0971234567", "1003", "10:00:00"),
    "this is not a mobile money message",
    msg("SHOPRITE", "1001")
  ].join("\n");

  const { status, body } = await post("/api/import", { text });
  expect(status).toBe(200);
  expect(body).toMatchObject({ added: 3, duplicates: 1, aiApplied: 2 });
  expect(body.failed).toHaveLength(1);
  const byId = Object.fromEntries(body.addedTransactions.map((t) => [t.id, t]));
  expect(byId["mtn:1001"]).toMatchObject({ category: "Groceries", categorySource: "keyword" });
  expect(byId["mtn:1002"]).toMatchObject({ category: "Food & Dining", categorySource: "ai" });
  expect(aiCalls).toHaveLength(1);
  expect(JSON.stringify(aiCalls[0])).not.toContain("0971234567");
});

test("rejects empty or invalid import bodies", async () => {
  expect((await post("/api/import", { text: "  " })).status).toBe(400);
  const bad = await call("/api/import", { method: "POST", body: "{nope" });
  expect(bad.status).toBe(400);
});

test("summary keeps AI suggestions separate from confirmed spending", async () => {
  const { body } = await call("/api/summary?month=2026-10");
  expect(body.confirmedSpending).toBe(0);
  expect(body.suggestedSpending).toBe(6000);
  expect((await call("/api/summary?month=bad")).status).toBe(400);
});

test("review confirms, learns the merchant, and confirms similar pending items", async () => {
  const { body } = await patch("/api/transactions/" + encodeURIComponent("mtn:1002"), {
    category: "Food & Dining"
  });
  expect(body.transaction).toMatchObject({ categorySource: "user", needsCategoryReview: false });
  expect(body.similarUpdated).toBe(1);

  const list = (await call("/api/transactions")).body.transactions;
  expect(list.find((t) => t.id === "mtn:1003")).toMatchObject({
    categorySource: "user_rule", needsCategoryReview: false
  });

  // Next import of the same merchant uses the learned rule, no AI call.
  const before = aiCalls.length;
  const next = await post("/api/import", { text: msg("MAMA PUT 0971234567", "1004", "11:00:00") });
  expect(next.body.addedTransactions[0]).toMatchObject({
    category: "Food & Dining", categorySource: "user_rule", needsCategoryReview: false
  });
  expect(aiCalls).toHaveLength(before);
});

test("review rejects bad categories, unknown ids and counted transfers", async () => {
  const id = encodeURIComponent("mtn:1001");
  expect((await patch("/api/transactions/" + id, { category: "Spaceships" })).status).toBe(400);
  expect((await patch("/api/transactions/mtn%3A9999", { category: "Other" })).status).toBe(400);
  expect((await patch("/api/transactions/" + id, { category: "Transfer", countsAsExpense: true })).status).toBe(400);
});

test("unknown routes return 404 JSON", async () => {
  expect((await call("/api/nope")).status).toBe(404);
});
