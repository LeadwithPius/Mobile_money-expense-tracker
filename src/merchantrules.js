// Merchant rules: built-in keywords plus rules learned from user corrections.

export const KEYWORD_RULES = [
  { category: "Groceries", pattern: /\b(?:shoprite|pick\s*n\s*pay|choppies|spar|food\s+lovers|melissa)\b/i },
  { category: "Food & Dining", pattern: /\b(?:kfc|hungry\s+lion|nando'?s|pizza\s+inn|debonairs|steers|chicken\s+inn|galito'?s)\b/i },
  { category: "Transport", pattern: /\b(?:uber|yango|bolt|taxi|engen|total\s*energies|puma\s+energy|fuel|bus\s+ticket)\b/i },
  { category: "Utilities", pattern: /\b(?:zesco|nwsc|lusaka\s+water|water\s+utility|dstv|gotv|startimes|multichoice)\b/i },
  { category: "Education", pattern: /\b(?:school|college|university|unza|school\s+fees|tuition)\b/i },
  { category: "Healthcare", pattern: /\b(?:pharmacy|clinic|hospital|medical|dental|laboratory)\b/i },
  { category: "Entertainment", pattern: /\b(?:netflix|showmax|betway|premierbet|sportybet|cinema)\b/i },
  { category: "Rent", pattern: /\b(?:rent|landlord)\b/i }
];

export function normalizeCounterparty(name) {
  return typeof name === "string"
    ? name.toLowerCase().replace(/\s+/g, " ").trim()
    : "";
}

export function keywordCategory(counterparty) {
  const text = typeof counterparty === "string" ? counterparty : "";
  return KEYWORD_RULES.find(({ pattern }) => pattern.test(text))?.category ?? null;
}

// rules: [{ key, category, countsAsExpense }]
export function findLearnedRule(rules, counterparty) {
  const key = normalizeCounterparty(counterparty);
  if (!key || !Array.isArray(rules)) return null;
  return rules.find((rule) => rule.key === key) ?? null;
}

export function upsertRule(rules, counterparty, category, countsAsExpense) {
  const key = normalizeCounterparty(counterparty);
  if (!key) return rules;
  const next = rules.filter((rule) => rule.key !== key);
  next.push({ key, category, countsAsExpense });
  return next;
}
