// Single source of truth for the categories users and the AI may choose from.

export const PAYMENT_CATEGORIES = [
  "Airtime",
  "Mobile Data",
  "Groceries",
  "Food & Dining",
  "Transport",
  "Utilities",
  "Rent",
  "Education",
  "Healthcare",
  "Shopping",
  "Entertainment",
  "Transfer",
  "Other"
];

export const RECEIVED_CATEGORIES = [
  "Money Received",
  "Salary",
  "Business Income",
  "Gift",
  "Refund",
  "Loan Received",
  "Transfer",
  "Other Money Received"
];

export function categoriesFor(transaction) {
  if (transaction.type === "received") return RECEIVED_CATEGORIES;
  if (transaction.type === "withdrawal") return ["Cash Withdrawal"];
  return PAYMENT_CATEGORIES;
}
