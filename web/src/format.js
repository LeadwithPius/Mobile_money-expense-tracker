export const money = (ngwee) =>
  "K" + (ngwee / 100).toLocaleString("en-ZM", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const monthParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Lusaka", year: "numeric", month: "2-digit"
});

export function monthOf(date = new Date()) {
  const parts = monthParts.formatToParts(date);
  return parts.find((p) => p.type === "year").value + "-" + parts.find((p) => p.type === "month").value;
}

export function shiftMonth(month, delta) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0");
}

export function monthLabel(month) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", {
    month: "long", year: "numeric", timeZone: "UTC"
  });
}

export const dateLabel = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric", month: "short", timeZone: "Africa/Lusaka"
  });

export const isPending = (t) => t.needsCategoryReview === true || t.countsAsExpense === null;
