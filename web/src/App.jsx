import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";
import { isPending } from "./format.js";
import AddScreen from "./AddScreen.jsx";
import ReviewScreen from "./ReviewScreen.jsx";
import SummaryScreen from "./SummaryScreen.jsx";

const TABS = [
  { id: "add", label: "Add" },
  { id: "review", label: "Review" },
  { id: "summary", label: "Summary" }
];

export default function App() {
  const [tab, setTab] = useState("add");
  const [transactions, setTransactions] = useState(null);
  const [categories, setCategories] = useState({ payment: [], received: [] });
  const [aiEnabled, setAiEnabled] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [version, setVersion] = useState(0); // bumps when data changes

  const refresh = useCallback(async () => {
    try {
      const { transactions } = await api.transactions();
      setTransactions(transactions);
      setVersion((v) => v + 1);
      setLoadError("");
    } catch (error) {
      setLoadError(error.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    api.categories().then(setCategories).catch(() => {});
    api.health().then((h) => setAiEnabled(h.aiEnabled)).catch(() => {});
  }, [refresh]);

  const pendingCount = (transactions ?? []).filter(isPending).length;

  return (
    <div className="app">
      <header className="top">
        <h1>Spendwise</h1>
        <p>Paste your mobile money messages. We sort the spending.</p>
      </header>

      {loadError && (
        <div className="notice error" role="alert">
          Can't reach the server. {loadError}{" "}
          <button className="link" onClick={refresh}>Try again</button>
        </div>
      )}

      <main>
        {tab === "add" && (
          <AddScreen
            aiEnabled={aiEnabled}
            onImported={refresh}
            goReview={() => setTab("review")}
            pendingCount={pendingCount}
          />
        )}
        {tab === "review" && (
          <ReviewScreen
            transactions={transactions}
            categories={categories}
            onChanged={refresh}
            goAdd={() => setTab("add")}
            goSummary={() => setTab("summary")}
          />
        )}
        {tab === "summary" && (
          <SummaryScreen version={version} pendingCount={pendingCount} goReview={() => setTab("review")} />
        )}
      </main>

      <nav className="tabs" aria-label="Main">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            className={tab === id ? "tab active" : "tab"}
            aria-current={tab === id ? "page" : undefined}
            onClick={() => setTab(id)}
          >
            {label}
            {id === "review" && pendingCount > 0 && <span className="badge">{pendingCount}</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}
