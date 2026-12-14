import { keywordCategory, normalizeCounterparty } from "./merchantRules.js";

const PAYMENT_RULES = [
  {
    category: "Mobile Data",
    pattern: /\\b(?:mobile\\s+money\\s+data\\s+bundle|data\\s+bundles?)\\b/i
  },
  {
    category: "Airtime",
    pattern: /\\bairtime\\b/i
  }
];

export function categorizeTransaction(transaction, { rules = [] } = {}) {
  if (
    transaction === null ||
    typeof transaction !== "object" ||
    Array.isArray(transaction)
  ) {
    throw new TypeError("Expected a parsed transaction object.");
  }

  if (transaction.type === "withdrawal") {
    return {
      ...transaction,
      category: "Cash Withdrawal",
      categorySource: "transaction_type",
      needsCategoryReview: false,
      countsAsExpense: false
    };
  }

  if (transaction.type === "received") {
    return {
      ...transaction,
      category: "Money Received",
      categorySource: "transaction_type",
      needsCategoryReview: true,
      countsAsExpense: false
    };
  }

  if (transaction.type === "payment") {
    const counterparty =
      typeof transaction.counterparty === "string"
        ? transaction.counterparty.trim()
        : "";

    const key = normalizeCounterparty(counterparty);
    const learned = Array.isArray(rules)
      ? rules.find((rule) =>
          normalizeCounterparty(rule.normalizedCounterparty ?? rule.counterparty) === key
        )
      : null;

    if (learned) {
      return {
        ...transaction,
        category: learned.category,
        categorySource: "user_rule",
        needsCategoryReview: false,
        countsAsExpense: learned.category === "Transfer"
          ? false
          : Boolean(learned.countsAsExpense)
      };
    }

    const rule = PAYMENT_RULES.find(({ pattern }) => pattern.test(counterparty));
    if (rule) {
      return {
        ...transaction,
        category: rule.category,
        categorySource: "rule",
        needsCategoryReview: true,
        countsAsExpense: true
      };
    }

    const suggestedCategory = keywordCategory(counterparty);
    if (suggestedCategory) {
      return {
        ...transaction,
        category: suggestedCategory,
        categorySource: "keyword",
        needsCategoryReview: true,
        countsAsExpense: true
      };
    }
  }

  return {
    ...transaction,
    category: "Uncategorized",
    categorySource: "fallback",
    needsCategoryReview: true,
    countsAsExpense: null
  };
}
