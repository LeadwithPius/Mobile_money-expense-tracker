import { test, expect } from "vitest";
import { categorizeTransaction } from "../src/categorizer.js";
import { keywordCategory, normalizeCounterparty, upsertRule } from "../src/merchantRules.js";

const payment = (counterparty) => ({
  type: "payment", direction: "outgoing", amount: 5000, counterparty
});

test("suggests categories from merchant keywords, still needing review", () => {
  expect(categorizeTransaction(payment("SHOPRITE LUSAKA"))).toMatchObject({
    category: "Groceries", categorySource: "keyword",
    needsCategoryReview: true, countsAsExpense: true
  });
  expect(keywordCategory("ZESCO PREPAID")).toBe("Utilities");
  expect(keywordCategory("Yango ride")).toBe("Transport");
});

test("does not guess for ambiguous merchants", () => {
  expect(categorizeTransaction(payment("AIRTEL NFS"))).toMatchObject({
    category: "Uncategorized", countsAsExpense: null
  });
});

test("a learned merchant rule overrides keywords and is already confirmed", () => {
  const rules = upsertRule([], "  Shoprite   Lusaka ", "Other", true);
  expect(normalizeCounterparty("  Shoprite   Lusaka ")).toBe("shoprite lusaka");
  expect(categorizeTransaction(payment("SHOPRITE LUSAKA"), { rules })).toMatchObject({
    category: "Other", categorySource: "user_rule",
    needsCategoryReview: false, countsAsExpense: true
  });
});

test("learned rules do not apply to received money or withdrawals", () => {
  const rules = upsertRule([], "Bob", "Groceries", true);
  const received = { type: "received", direction: "incoming", amount: 100, counterparty: "Bob" };
  expect(categorizeTransaction(received, { rules }).category).toBe("Money Received");
});
