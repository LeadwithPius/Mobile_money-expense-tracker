import { loadTransactions, saveTransactions } from "./storage.js";
import { loadRules, saveRules } from "./rulesStorage.js";
import { withStorageLock } from "./storageQueue.js";
import { categoriesFor } from "./categories.js";
import { normalizeCounterparty, upsertRule } from "./merchantRules.js";

export class ReviewError extends Error {}

export const transactionId = (t) => `${t.provider}:${t.referenceCode}`;

// Confirms a category for one transaction. For payments it also remembers the
// choice for that merchant and confirms other pending payments from the same
// merchant (unless applyToSimilar is false).
export function reviewTransaction({
  id,
  category,
  countsAsExpense,
  applyToSimilar = true
}) {
  return withStorageLock(async () => {
    const transactions = await loadTransactions();
    const matches = transactions
      .map((t, index) => ({ t, index }))
      .filter(({ t }) => transactionId(t) === id);

    if (matches.length !== 1) {
      throw new ReviewError("Transaction not found.");
    }

    const { t: target, index } = matches[0];

    if (!categoriesFor(target).includes(category)) {
      throw new ReviewError("That category is not allowed for this transaction.");
    }

    let expense = false;

    if (target.type === "payment") {
      expense = typeof countsAsExpense === "boolean"
        ? countsAsExpense
        : category !== "Transfer";

      if (category === "Transfer" && expense) {
        throw new ReviewError("Transfers are not counted as spending.");
      }
    }

    const reviewedAt = new Date().toISOString();
    const confirmed = {
      category,
      categorySource: "user",
      needsCategoryReview: false,
      countsAsExpense: expense,
      reviewedAt
    };

    const key = normalizeCounterparty(target.counterparty);
    let similarUpdated = 0;

    const updated = transactions.map((t, i) => {
      if (i === index) return { ...t, ...confirmed };

      if (
        applyToSimilar &&
        target.type === "payment" &&
        key &&
        t.type === "payment" &&
        t.needsCategoryReview === true &&
        t.categorySource !== "user" &&
        normalizeCounterparty(t.counterparty) === key
      ) {
        similarUpdated++;
        return { ...t, ...confirmed, categorySource: "user_rule" };
      }

      return t;
    });

    await saveTransactions(updated);

    if (target.type === "payment" && key) {
      const rules = await loadRules();
      await saveRules(upsertRule(rules, target.counterparty, category, expense));
    }

    return { transaction: updated[index], similarUpdated };
  });
}
