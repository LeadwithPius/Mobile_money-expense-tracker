import { useState } from "react";
import { api } from "./api.js";

const REASONS = {
  unsupported_or_invalid_message: "Not a message we can read yet",
  missing_transaction_id: "No transaction ID",
  conflicting_transaction_details: "Same ID, different details"
};

export default function AddScreen({ aiEnabled, onImported, goReview, pendingCount }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  async function analyze() {
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const res = await api.importText(text);
      setResult(res);
      setText("");
      await onImported();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const lines = text.split(/\r?\n/).filter((l) => l.trim()).length;

  return (
    <section className="screen">
      <label htmlFor="paste" className="field-label">Paste messages</label>
      <textarea
        id="paste"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste one or many MTN messages here, one per line."
        rows={8}
        spellCheck={false}
      />
      <button className="primary" disabled={busy || !text.trim()} onClick={analyze}>
        {busy ? "Reading…" : lines > 1 ? `Analyze ${lines} messages` : "Analyze"}
      </button>
      <p className="hint">
        {aiEnabled
          ? "Unrecognised merchants get an AI suggestion. Only the merchant name and amount are sent, never the full message or numbers. You confirm everything."
          : "Merchants are sorted with built-in rules and your past choices."}
      </p>

      {error && <div className="notice error" role="alert">{error}</div>}

      {result && (
        <div className="card result" role="status">
          <h2>
            {result.added > 0
              ? `${result.added} new transaction${result.added === 1 ? "" : "s"}`
              : "Nothing new to add"}
          </h2>
          <ul>
            {result.duplicates > 0 && <li>{result.duplicates} already saved, skipped</li>}
            {result.aiApplied > 0 && <li>{result.aiApplied} sorted by AI, please check</li>}
            {result.aiError && <li>AI was unavailable, so those need a category from you</li>}
            {result.failed.length > 0 && (
              <li>
                {result.failed.length} couldn't be read (line{" "}
                {result.failed.map((f) => f.line).join(", ")}):{" "}
                {REASONS[result.failed[0].reason] ?? "unknown format"}
              </li>
            )}
            {result.needsReview.length > 0 && (
              <li>
                {result.needsReview.length} held back: {REASONS[result.needsReview[0].reason] ?? "needs a look"}
              </li>
            )}
          </ul>
          {pendingCount > 0 && (
            <button className="primary" onClick={goReview}>
              Check {pendingCount} categor{pendingCount === 1 ? "y" : "ies"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
