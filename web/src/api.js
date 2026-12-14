async function request(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "content-type": "application/json" }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Something went wrong. Try again.");
  return body;
}

export const api = {
  health: () => request("/api/health"),
  categories: () => request("/api/categories"),
  transactions: () => request("/api/transactions"),
  summary: (month) => request("/api/summary" + (month ? `?month=${month}` : "")),
  importText: (text) => request("/api/import", { method: "POST", body: JSON.stringify({ text }) }),
  review: (id, category, applyToSimilar = true) =>
    request("/api/transactions/" + encodeURIComponent(id), {
      method: "PATCH",
      body: JSON.stringify({ category, applyToSimilar })
    })
};
