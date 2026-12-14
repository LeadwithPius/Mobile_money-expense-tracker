import { test, expect } from "vitest";
import {
  suggestCategories, applySuggestions, createAiEnricher, maskCounterparty
} from "../src/aiCategorizer.js";

const tx = (counterparty, amount = 2500, extra = {}) => ({
  type: "payment", counterparty, amount, categorySource: "fallback",
  category: "Uncategorized", needsCategoryReview: true, countsAsExpense: null, ...extra
});

function fakeFetch(results, { ok = true, status = 200, calls = [] } = {}) {
  const fn = async (url, init) => {
    calls.push({ url, init, body: JSON.parse(init.body) });
    return {
      ok, status,
      json: async () => ({ content: [{ type: "tool_use", input: { results } }] })
    };
  };
  fn.calls = calls;
  return fn;
}

test("masks long digit runs such as phone numbers", () => {
  expect(maskCounterparty("JOHN BANDA 0961234567")).toBe("JOHN BANDA ***");
});

test("sends only masked merchant and amount, one item per unique merchant", async () => {
  const f = fakeFetch([
    { id: 0, category: "Food & Dining", confidence: 0.9 },
    { id: 1, category: "Transport", confidence: 0.8 }
  ]);
  const map = await suggestCategories(
    [tx("Mama Put 0971234567"), tx("mama put 0971234567"), tx("Quick Ride")],
    { apiKey: "k", fetchImpl: f }
  );
  expect(f.calls).toHaveLength(1);
  const sent = f.calls[0].body.messages[0].content;
  expect(sent).toContain("Mama Put ***");
  expect(sent).not.toContain("0971234567");
  expect(f.calls[0].init.headers["x-api-key"]).toBe("k");
  expect(map.get("mama put 0971234567").category).toBe("Food & Dining");
  expect(map.size).toBe(2);
});

test("drops low-confidence, unknown-category and malformed suggestions", async () => {
  const f = fakeFetch([
    { id: 0, category: "Groceries", confidence: 0.3 },
    { id: 1, category: "Spaceships", confidence: 0.99 },
    { id: 2, category: "Rent", confidence: "high" },
    { id: 9, category: "Rent", confidence: 0.9 },
    { id: 3, category: "Healthcare", confidence: 0.7 }
  ]);
  const map = await suggestCategories(
    [tx("a"), tx("b"), tx("c"), tx("d")], { apiKey: "k", fetchImpl: f }
  );
  expect([...map.keys()]).toEqual(["d"]);
});

test("applies suggestions as unconfirmed and treats Transfer as non-spending", () => {
  const suggestions = new Map([
    ["shop", { category: "Shopping", confidence: 0.8 }],
    ["pal", { category: "Transfer", confidence: 0.9 }]
  ]);
  const input = [tx("Shop"), tx("Pal"), tx("Other"), tx("Shop", 1, { categorySource: "user" })];
  const { transactions, applied } = applySuggestions(input, suggestions);
  expect(applied).toBe(2);
  expect(transactions[0]).toMatchObject({
    category: "Shopping", categorySource: "ai", needsCategoryReview: true, countsAsExpense: true
  });
  expect(transactions[1]).toMatchObject({ category: "Transfer", countsAsExpense: false });
  expect(transactions[2].category).toBe("Uncategorized");
  expect(transactions[3].categorySource).toBe("user");
});

test("is disabled without a key and survives API failures", async () => {
  expect(createAiEnricher({})).toBeNull();
  const enrich = createAiEnricher({ apiKey: "k", fetchImpl: fakeFetch([], { ok: false, status: 500 }) });
  const input = [tx("Shop")];
  const result = await enrich(input);
  expect(result.transactions).toEqual(input);
  expect(result.applied).toBe(0);
  expect(result.error).toContain("500");
});
