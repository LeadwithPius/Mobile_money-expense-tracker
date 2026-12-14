import { useMemo, useState } from "react";
import { api } from "./api.js";
import { dateLabel, isPending, money } from "./format.js";

function describe(t) {
  if (t.categorySource === "ai") return { label: "AI suggestion", tone: "ai" };
  if (t.categorySource === "keyword" || t.categorySource === "rule") return { label: "Looks like", tone: "rule" };
  return { label: "Not sure yet", tone: "none" };
}

export default function ReviewScreen({ transactions, categories, onChanged, goAdd, goSummary }) {
  const [skipped, setSkipped] = useState(() => new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const pending = useMemo(
    () => (transactions ?? []).filter((t) => isPending(t) && !skipped.has(t.id)),
    [transactions, skipped]
  );

  if (transactions === null) return <section className="screen"><p className="hint">Loading…</p></section>;

  if (pending.length === 0) {
    const hadSkipped = skipped.size > 0;
    return (
      <section className="screen empty">
        <h2>{transactions.length === 0 ? "Nothing here yet" : "All caught up"}</h2>
        <p className="hint">
          {transactions.length === 0
            ? "Paste a few messages to get started."
            : hadSkipped
              ? "You skipped a few. They'll be back next time."
              : "Every transaction has a category."}
        </p>
        {transactions.length === 0
          ? <button className="primary" onClick={goAdd}>Paste messages</button>
          : <button className="primary" onClick={goSummary}>See your summary</button>}
      </section>
    );
  }

  const t = pending[0];
  const options = t.type === "received" ? categories.received : categories.payment;
  const suggested = t.category !== "Uncategorized" && t.category !== "Money Received" ? t.category : null;
  const source = describe(t);

  async function choose(category) {
    setBusy(true);
    setError("");
    try {
      const res = await api.review(t.id, category);
      setToast(
        res.similarUpdated > 0
          ? `Saved. Also sorted ${res.similarUpdated} more from ${t.counterparty}.`
          : "Saved."
      );
      await onChanged();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="screen">
      <p className="progress">{pending.length} left to check</p>

      <div className="card review-card">
        <p className="muted">{t.type === "received" ? "Received from" : "Paid to"}</p>
        <h2 className="merchant">{t.counterparty ?? "Unknown"}</h2>
        <p className="amount">{money(t.amount)}</p>
        <p className="muted">{dateLabel(t.occurredAt)}</p>

        {suggested && (
          <p className={"source " + source.tone}>
            {source.label}: <strong>{suggested}</strong>
            {t.aiConfidence != null && ` (${Math.round(t.aiConfidence * 100)}% sure)`}
          </p>
        )}
        {!suggested && <p className={"source none"}>Pick the best fit below.</p>}
      </div>

      <div className="chips" role="group" aria-label="Choose a category">
        {options.map((c) => (
          <button
            key={c}
            className={c === suggested ? "chip suggested" : "chip"}
            disabled={busy}
            onClick={() => choose(c)}
          >
            {c}
          </button>
        ))}
      </div>

      <button
        className="link skip"
        disabled={busy}
        onClick={() => setSkipped((s) => new Set(s).add(t.id))}
      >
        Skip for now
      </button>

      {error && <div className="notice error" role="alert">{error}</div>}
      {toast && !error && <p className="toast" role="status">{toast}</p>}
    </section>
  );
}
