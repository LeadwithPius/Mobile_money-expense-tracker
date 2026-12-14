import { PAYMENT_CATEGORIES } from "./categories.js";

export function normalizeCounterparty(value) {
  return typeof value === "string"
    ? value.trim().replace(/\\s+/g, " ").toLowerCase()
    : "";
}

const KEYWORD_RULES = [
  { category: "Groceries", pattern: /\\b(shoprite|pick\\s*n\\s*pay|spar|choppies|melissa|supermarket|grocery)\\b/i },
  { category: "Food & Dining", pattern: /\\b(hungry\\s*lion|kfc|chicken\\s*inn|nando'?s|pizza|restaurant|cafe|café|takeaway|mama\\s*put)\\b/i },
  { category: "Transport", pattern: /\\b(yango|taxi|bus|intercity|fuel|petrol|diesel|bolt)\\b/i },
  { category: "Utilities", pattern: /\\b(zesco|electricity|water\\s*utility|lwsc|lusaka\\s*water|prepaid\\s*power)\\b/i },
  { category: "Healthcare", pattern: /\\b(pharmacy|hospital|clinic|medical|chemist)\\b/i },
  { category: "Education", pattern: /\\b(school|university|tuition|college|unilus|cbu)\\b/i }
];

export function keywordCategory(counterparty) {
  const name = typeof counterparty === "string" ? counterparty.trim() : "";
  if (!name) return null;
  return KEYWORD_RULES.find(({ pattern }) => pattern.test(name))?.category ?? null;
}

export function upsertRule(rules, counterparty, category, countsAsExpense = category !== "Transfer") {
  if (!Array.isArray(rules)) throw new TypeError("Merchant rules must be an array.");
  if (!PAYMENT_CATEGORIES.includes(category)) {
    throw new TypeError("Unsupported merchant rule category.");
  }

  const normalizedCounterparty = normalizeCounterparty(counterparty);
  if (!normalizedCounterparty) throw new TypeError("Merchant name is required.");

  const next = rules.filter(
    (rule) => normalizeCounterparty(rule.normalizedCounterparty ?? rule.counterparty) !== normalizedCounterparty
  );

  next.push({
    counterparty: String(counterparty).trim().replace(/\\s+/g, " "),
    normalizedCounterparty,
    category,
    countsAsExpense: category === "Transfer" ? false : Boolean(countsAsExpense)
  });

  return next;
}
