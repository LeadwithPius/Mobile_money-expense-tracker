import { useEffect, useState } from "react";
import { api } from "./api.js";
import { money, monthLabel, monthOf, shiftMonth } from "./format.js";

export default function SummaryScreen({ version, pendingCount, goReview }) {
  const thisMonth = monthOf();
  const [month, setMonth] = useState(thisMonth);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let current = true;
    api.summary(month)
      .then((s) => { if (current) { setSummary(s); setError(""); } })
      .catch((e) => { if (current) setError(e.message); });
    return () => { current = false; };
  }, [month, version]);

  const rows = summary
    ? [...summary.categories]
        .map((r) => ({ ...r, total: r.confirmed + r.suggested }))
        .sort((a, b) => b.total - a.total)
    : [];
  const max = rows.length ? rows[0].total : 1;

  return (
    <section className="screen">
      <div className="month">
        <button aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
        <h2>{monthLabel(month)}</h2>
        <button
          aria-label="Next month"
          disabled={month >= thisMonth}
          onClick={() => setMonth(shiftMonth(month, 1))}
        >›</button>
      </div>

      {error && <div className="notice error" role="alert">{error}</div>}
      {!summary && !error && <p className="hint">Loading…</p>}

      {summary && (
        <>
          <div className="card big">
            <p className="muted">Spent (confirmed)</p>
            <p className="total">{money(summary.confirmedSpending)}</p>
            {summary.suggestedSpending > 0 && (
              <p className="muted">
                + {money(summary.suggestedSpending)} waiting for your check
              </p>
            )}
            {pendingCount > 0 && (
              <button className="link" onClick={goReview}>Check {pendingCount} now</button>
            )}
          </div>

          {rows.length > 0 ? (
            <div className="card">
              <h3>By category</h3>
              <ul className="bars">
                {rows.map((r) => (
                  <li key={r.category}>
                    <div className="bar-head">
                      <span>{r.category}</span>
                      <span>{money(r.total)}</span>
                    </div>
                    <div className="bar" aria-hidden="true">
                      <span className="confirmed" style={{ width: (r.confirmed / max) * 100 + "%" }} />
                      <span className="suggested" style={{ width: (r.suggested / max) * 100 + "%" }} />
                    </div>
                  </li>
                ))}
              </ul>
              <p className="legend">
                <span className="dot confirmed" /> Confirmed <span className="dot suggested" /> Suggested
              </p>
            </div>
          ) : (
            <p className="hint">No spending in {monthLabel(month)}.</p>
          )}

          <div className="grid">
            <div className="card small"><p className="muted">Money received</p><p>{money(summary.received)}</p></div>
            <div className="card small"><p className="muted">Cash withdrawn</p><p>{money(summary.withdrawals)}</p></div>
            <div className="card small"><p className="muted">Known fees</p><p>{money(summary.knownFees)}</p></div>
          </div>

          <p className="hint">
            Money received isn't counted as income and withdrawals aren't counted as spending. Fees are shown
            separately{summary.unknownFeeCount > 0 ? ` (${summary.unknownFeeCount} messages didn't include one)` : ""}.
            These totals aren't your wallet balance.
          </p>
        </>
      )}
    </section>
  );
}
