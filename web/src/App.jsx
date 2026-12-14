import { useEffect, useMemo, useState } from "react";
import { api } from "./api.js";
import { money, dateLabel, isPending, monthOf, monthLabel, shiftMonth } from "./format.js";

const NAV = [
  ["dashboard", "Dashboard", "⌂"],
  ["transactions", "Transactions", "⇄"],
  ["budgets", "Budgets", "◷"],
  ["wallets", "Wallets", "▣"],
  ["reports", "Reports", "▥"],
  ["settings", "Settings", "⚙"]
];

const DEMO_TRANSACTIONS = [
  { id:"demo-1", counterparty:"Shoprite", type:"payment", amount:128500, category:"Groceries", occurredAt:"2026-12-14T10:42:00+02:00", provider:"MTN MoMo", status:"Confirmed" },
  { id:"demo-2", counterparty:"Monthly salary", type:"received", amount:8500000, category:"Salary", occurredAt:"2026-12-13T08:15:00+02:00", provider:"Bank", status:"Confirmed" },
  { id:"demo-3", counterparty:"Yango", type:"payment", amount:64500, category:"Transport", occurredAt:"2026-12-12T18:21:00+02:00", provider:"Airtel Money", status:"Confirmed" },
  { id:"demo-4", counterparty:"Pick n Pay", type:"payment", amount:216300, category:"Groceries", occurredAt:"2026-12-12T13:09:00+02:00", provider:"MTN MoMo", status:"Review" },
  { id:"demo-5", counterparty:"ZESCO", type:"payment", amount:380000, category:"Utilities", occurredAt:"2026-12-11T09:32:00+02:00", provider:"Bank", status:"Confirmed" },
  { id:"demo-6", counterparty:"Cash withdrawal", type:"withdrawal", amount:500000, category:"Cash", occurredAt:"2026-12-10T16:04:00+02:00", provider:"MTN MoMo", status:"Confirmed" },
  { id:"demo-7", counterparty:"Hungry Lion", type:"payment", amount:87500, category:"Food & Dining", occurredAt:"2026-12-09T19:18:00+02:00", provider:"Airtel Money", status:"Confirmed" },
  { id:"demo-8", counterparty:"Freelance payment", type:"received", amount:2350000, category:"Business Income", occurredAt:"2026-12-08T11:02:00+02:00", provider:"Bank", status:"Confirmed" }
];

const WALLETS = [
  { name:"MTN MoMo", short:"MTN", balance:2845000, color:"gold", number:"•••• 4821", change:"+ K 420.00" },
  { name:"Airtel Money", short:"A", balance:1260000, color:"red", number:"•••• 1093", change:"+ K 180.00" },
  { name:"Zamtel Kwacha", short:"Z", balance:485000, color:"blue", number:"•••• 7752", change:"− K 65.00" },
  { name:"Bank account", short:"B", balance:4860000, color:"green", number:"•••• 2308", change:"+ K 1,200.00" },
  { name:"Cash", short:"K", balance:1080000, color:"orange", number:"Physical cash", change:"− K 120.00" }
];

const BUDGETS = [
  { name:"Groceries", spent:284000, limit:400000, color:"green" },
  { name:"Transport", spent:168000, limit:250000, color:"orange" },
  { name:"Food & Dining", spent:192000, limit:200000, color:"red" },
  { name:"Utilities", spent:380000, limit:500000, color:"blue" },
  { name:"Entertainment", spent:75000, limit:150000, color:"purple" }
];

const PAYMENT_CATEGORIES = ["Airtime","Mobile Data","Groceries","Food & Dining","Transport","Utilities","Rent","Education","Healthcare","Shopping","Entertainment","Transfer","Other"];
const RECEIVED_CATEGORIES = ["Money Received","Salary","Business Income","Gift","Refund","Loan Received","Transfer","Other Money Received"];
const categoryOptions = (transaction) => transaction.type === "received"
  ? RECEIVED_CATEGORIES
  : transaction.type === "withdrawal"
    ? ["Cash Withdrawal"]
    : PAYMENT_CATEGORIES;

function fmt(value) { return money(value); }
function Icon({ children }) { return <span className="icon" aria-hidden="true">{children}</span>; }
function Metric({ label, value, note, icon, tone, trend }) {
  return <article className="metric-card">
    <div className="metric-top"><span className={"metric-icon "+tone}><Icon>{icon}</Icon></span><span className="metric-note">{note}</span></div>
    <p className="metric-label">{label}</p><strong className="metric-value">{value}</strong>
    <span className="metric-trend">{trend}</span>
  </article>;
}
function SectionHeading({ title, sub, action }) {
  return <div className="section-heading"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{action}</div>;
}
function Badge({ children, tone="neutral" }) { return <span className={"badge "+tone}>{children}</span>; }

export default function App() {
  const [active, setActive] = useState("dashboard");
  const [transactions, setTransactions] = useState(DEMO_TRANSACTIONS);
  const [usingDemo, setUsingDemo] = useState(true);
  const [backendAvailable, setBackendAvailable] = useState(false);
  const [apiError, setApiError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");
  const [showImport, setShowImport] = useState(false);
  const [smsText, setSmsText] = useState("");
  const [importing, setImporting] = useState(false);
  const [toast, setToast] = useState("");
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState("");
  const [month, setMonth] = useState(monthOf());
  const [budgetPeriod, setBudgetPeriod] = useState("December 2026");
  const [aiEnabled, setAiEnabled] = useState(true);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [privacyMode, setPrivacyMode] = useState(true);

  async function refreshTransactions() {
    try {
      const result = await api.transactions();
      setBackendAvailable(true);
      const liveTransactions = Array.isArray(result.transactions) ? result.transactions : [];
      setTransactions(liveTransactions.map(t => ({
        ...t,
        provider: "MTN MoMo",
        status: isPending(t) ? "Review" : "Confirmed"
      })));
      setUsingDemo(false);
      setApiError("");
      await refreshSummary(month);
    } catch (error) {
      setBackendAvailable(false);
      setTransactions(DEMO_TRANSACTIONS);
      setUsingDemo(true);
      setSummary(null);
      setApiError(error.message);
    }
  }

  async function refreshSummary(selectedMonth = month) {
    try {
      const result = await api.summary(selectedMonth);
      setSummary(result);
      setSummaryError("");
    } catch (error) {
      setSummary(null);
      setSummaryError(error.message);
    }
  }

  useEffect(() => { refreshTransactions(); }, []);
  useEffect(() => {
    if (backendAvailable) refreshSummary(month);
  }, [month]);

  const pending = transactions.filter(t => t.status === "Review" || isPending(t)).length;
  const visibleTransactions = useMemo(() => transactions.filter(t => {
    const matchesSearch = (t.counterparty || "").toLowerCase().includes(search.toLowerCase()) ||
      (t.category || "").toLowerCase().includes(search.toLowerCase()) || (t.id || "").toLowerCase().includes(search.toLowerCase());
    const matchesFilter = filter === "All" || (filter === "Income" ? t.type === "received" : filter === "Expenses" ? t.type === "payment" : t.status === "Review");
    return matchesSearch && matchesFilter;
  }), [transactions, search, filter]);

  async function correctCategory(t, category) {
    if (!category) return;
    if (!usingDemo && t.id) {
      try {
        await api.review(t.id, category);
        await refreshTransactions();
        setToast("Category correction saved.");
      } catch (error) { setToast(error.message); }
    } else {
      setTransactions(current => current.map(row => row.id === t.id ? {...row, category, status:"Confirmed"} : row));
      setToast("Demo category updated. Connect the backend to save real corrections.");
    }
  }

  async function importMessages() {
    if (!smsText.trim()) return;
    setImporting(true);
    try {
      const result = await api.importText(smsText);
      const reviewCount = (result.needsReview || []).length;
      const failedCount = (result.failed || []).length;
      setToast(`${result.added} imported · ${result.duplicates} duplicates skipped · ${reviewCount} need review · ${failedCount} unsupported messages${result.aiError ? " · AI suggestions unavailable" : ""}.`);
      setSmsText("");
      setShowImport(false);
      await refreshTransactions();
    } catch (error) { setToast("Import unavailable: " + error.message); }
    finally { setImporting(false); }
  }

  function exportCsv() {
    const rows = [["Date","Description","Type","Category","Provider","Amount (ZMW)"], ...transactions.map(t => [
      t.occurredAt, t.counterparty || "", t.type, t.category || "", t.provider || "MTN MoMo", (t.amount / 100).toFixed(2)
    ])];
    const csv = rows.map(row => row.map(v => '"' + String(v).replaceAll('"','""') + '"').join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], {type:"text/csv;charset=utf-8"}));
    const a = document.createElement("a"); a.href = url; a.download = "spendwise-transactions.csv"; a.click(); URL.revokeObjectURL(url);
    setToast("Transaction export prepared.");
  }

  const pageTitle = NAV.find(item => item[0] === active)?.[1] || "Dashboard";

  return <div className="shell">
    <aside className="sidebar">
      <div className="brand"><div className="brand-mark">s.</div><div><strong>spendwise</strong><small>PERSONAL FINANCE</small></div></div>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav" aria-label="Main navigation">
        {NAV.map(([id,label,icon]) => <button key={id} className={"nav-item "+(active===id?"selected":"")} onClick={() => setActive(id)}>
          <Icon>{icon}</Icon><span>{label}</span>{id==="transactions" && pending>0 && <b className="nav-count">{pending}</b>}
        </button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="help-card"><div className="help-symbol">✦</div><strong>Money, made clearer.</strong><p>Understand your spending and make confident decisions.</p></div>
        <div className="profile"><div className="avatar">BP</div><div><strong>Personal workspace</strong><small>Demo account</small></div><span className="profile-dots">•••</span></div>
      </div>
    </aside>

    <main className="main-area">
      <header className="topbar">
        <div className="mobile-brand"><span className="brand-mark">s.</span><strong>spendwise</strong></div>
        <div className="breadcrumbs"><span>Workspace</span><b>/</b><strong>{pageTitle}</strong></div>
        <div className="top-actions">
          <label className="global-search"><Icon>⌕</Icon><input aria-label="Search transactions" placeholder="Search transactions..." value={search} onChange={e => {setSearch(e.target.value);setActive("transactions");}}/><kbd>⌘ K</kbd></label>
          <button className="icon-button" aria-label="Export transactions" title="Export transactions" onClick={exportCsv}>⇩</button>
          <div className="avatar top-avatar">BP</div>
        </div>
      </header>

      <div className="content">
        <div className="demo-banner"><span>✦</span><div><strong>Interactive product preview</strong><small>Transactions and selected-month totals connect to the local API. Wallet balances, budgets and historical charts remain illustrative until those features are implemented.</small></div><Badge tone="demo">{usingDemo ? "DEMO MODE" : "LIVE TRANSACTIONS"}</Badge></div>
        {apiError && <div className="api-banner">Backend connection not available. The interface is using sample data while the API is prepared. <button onClick={refreshTransactions}>Retry</button></div>}
        {toast && <div className="toast-banner" role="status">{toast}<button onClick={() => setToast("")}>×</button></div>}

        {active === "dashboard" && <Dashboard onNavigate={setActive} transactions={transactions} summary={summary} usingDemo={usingDemo} />}
        {active === "transactions" && <Transactions transactions={visibleTransactions} search={search} setSearch={setSearch} filter={filter} setFilter={setFilter} onCategory={correctCategory} onImport={() => setShowImport(v => !v)} showImport={showImport} smsText={smsText} setSmsText={setSmsText} importing={importing} importMessages={importMessages} backendAvailable={backendAvailable} />}
        {active === "budgets" && <Budgets period={budgetPeriod} setPeriod={setBudgetPeriod} />}
        {active === "wallets" && <Wallets />}
        {active === "reports" && <Reports month={month} setMonth={setMonth} summary={summary} usingDemo={usingDemo} summaryError={summaryError} />}
        {active === "settings" && <Settings aiEnabled={aiEnabled} setAiEnabled={setAiEnabled} alertsEnabled={alertsEnabled} setAlertsEnabled={setAlertsEnabled} privacyMode={privacyMode} setPrivacyMode={setPrivacyMode} exportCsv={exportCsv} />}
      </div>
      <footer className="footer">Spendwise <span>·</span> A clearer view of your money <span className="footer-right">Zambia · ZMW</span></footer>
    </main>
  </div>;
}

function Dashboard({ onNavigate, transactions, summary, usingDemo }) {
  const recent = transactions.slice(0,5);
  const received = usingDemo ? 2485000 : (summary?.received ?? 0);
  const confirmedSpending = usingDemo ? 1562000 : (summary?.confirmedSpending ?? 0);
  const needsReviewCount = usingDemo ? 1 : (summary?.needsReviewCount ?? 0);
  const undecidedPayments = usingDemo ? 216300 : (summary?.undecidedPayments ?? 0);
  const categoryRows = usingDemo
    ? [
        { category: "Groceries", amount: 468000, percentage: 30 },
        { category: "Housing", amount: 359200, percentage: 23 },
        { category: "Transport", amount: 249900, percentage: 16 },
        { category: "Utilities", amount: 187400, percentage: 12 },
        { category: "Other", amount: 297500, percentage: 19 }
      ]
    : (summary?.categories ?? []).map(row => ({
        category: row.category,
        amount: row.confirmed + row.suggested,
        percentage: 0
      }));
  const categoryTotal = categoryRows.reduce((total, row) => total + row.amount, 0);
  categoryRows.forEach(row => {
    row.percentage = categoryTotal ? Math.round(row.amount / categoryTotal * 100) : 0;
  });
  const categoryClasses = ["cat-green", "cat-orange", "cat-blue", "cat-purple", "cat-grey"];
  return <>
    <div className="welcome-row"><div><p className="eyebrow">MONDAY, 14 DECEMBER 2026</p><h1>Your money at a glance<span>.</span></h1><p className="page-subtitle">Here’s what’s happening with your finances.</p></div><button className="button-primary" onClick={() => onNavigate("transactions")}>＋ Add transaction</button></div>
    <div className="metric-grid">
      <Metric label="Money received" value={fmt(received)} note="Selected month" icon="↙" tone="mint" trend={usingDemo ? "Illustrative preview figure" : "All recorded incoming transactions"}/>
      <Metric label="Confirmed spending" value={fmt(confirmedSpending)} note="Selected month" icon="↗" tone="peach" trend={usingDemo ? "Illustrative preview figure" : "Reviewed payments marked as expenses"}/>
      <Metric label="Transactions to review" value={String(needsReviewCount)} note="Needs attention" icon="◈" tone="lavender" trend={usingDemo ? "Illustrative preview count" : "Includes unconfirmed classifications"}/>
      <Metric label="Undecided payments" value={fmt(undecidedPayments)} note="Selected month" icon="✳" tone="sky" trend={usingDemo ? "Illustrative preview figure" : "Not counted as confirmed spending"}/>
    </div>
    <div className="dashboard-grid">
      <section className="panel spending-panel">
        <SectionHeading title="Cash flow" sub="Historical chart is illustrative until monthly trend aggregation is added" action={<Badge tone="demo">SAMPLE TREND</Badge>}/>
        <div className="chart-legend"><span><i className="legend-dot income-dot"/>Income</span><span><i className="legend-dot expense-dot"/>Expenses</span><strong>Historical comparison <b>Illustrative</b></strong></div>
        <div className="bar-chart">
          {[
            ["Jul",72,48],["Aug",84,58],["Sep",66,50],["Oct",92,62],["Nov",78,55],["Dec",96,61]
          ].map(([label,income,expense]) => <div className="bar-group" key={label}><div className="bar-pair"><span className="chart-bar income-bar" style={{height:income+"%"}}/><span className="chart-bar expense-bar" style={{height:expense+"%"}}/></div><small>{label}</small></div>)}
        </div>
        <div className="chart-axis"><span>K 0</span><span>K 5k</span><span>K 10k</span><span>K 15k</span><span>K 20k</span></div>
      </section>
      <section className="panel category-panel">
        <SectionHeading title="Where it goes" sub="Spending by category" action={<button className="text-action" onClick={() => onNavigate("reports")}>View report →</button>}/>
        <div className="donut-wrap"><div className="donut"><div><strong>{fmt(categoryTotal)}</strong><small>Recorded spending</small></div></div></div>
        <div className="category-legend">
          {categoryRows.map((row,index)=><div className="category-row" key={row.category}><i className={"legend-dot "+categoryClasses[index % categoryClasses.length]}/><span>{row.category}</span><strong>{fmt(row.amount)}</strong><small>{row.percentage}%</small></div>)}
          {categoryRows.length===0&&<p className="muted-note">No reviewed spending categories are available for this month yet.</p>}
        </div>
      </section>
    </div>
    <div className="lower-grid">
      <section className="panel wallet-panel">
        <SectionHeading title="Your wallets" sub="Balances across your accounts" action={<button className="text-action" onClick={() => onNavigate("wallets")}>All wallets →</button>}/>
        {usingDemo ? <div className="wallet-mini-grid">{WALLETS.slice(0,4).map(w=><div className="wallet-mini" key={w.name}><div className={"wallet-logo "+w.color}>{w.short}</div><div className="wallet-info"><strong>{w.name}</strong><small>{w.number}</small></div><b>{fmt(w.balance)}</b></div>)}</div> : <div className="wallet-note"><p>Wallet balances are not yet calculated from imported messages. Add opening balances and wallet reconciliation before treating any figure as available cash.</p></div>}
      </section>
      <section className="panel recent-panel">
        <SectionHeading title="Recent transactions" sub="Your latest activity" action={<button className="text-action" onClick={() => onNavigate("transactions")}>View all →</button>}/>
        <div className="recent-list">{recent.slice(0,4).map(t=><div className="recent-item" key={t.id}><div className="merchant-avatar">{(t.counterparty||"M").slice(0,1).toUpperCase()}</div><div className="recent-description"><strong>{t.counterparty}</strong><small>{t.category || "Needs category"} · {dateLabel(t.occurredAt)}</small></div><b className={t.type==="received"?"positive":"negative"}>{t.type==="received"?"+":"−"}{fmt(t.amount)}</b></div>)}</div>
      </section>
    </div>
  </>;
}

function Transactions({ transactions, search, setSearch, filter, setFilter, onCategory, onImport, showImport, smsText, setSmsText, importing, importMessages, backendAvailable }) {
  return <>
    <div className="welcome-row"><div><p className="eyebrow">YOUR ACTIVITY</p><h1>Transactions<span>.</span></h1><p className="page-subtitle">Every payment, receipt and transfer in one place.</p></div><button className="button-primary" onClick={onImport}>＋ Import SMS</button></div>
    {showImport && <section className="panel import-panel"><div className="section-heading"><div><h2>Import mobile money messages</h2><p>Paste MTN messages, one per line.</p></div><button className="close-button" onClick={onImport}>×</button></div><textarea value={smsText} onChange={e=>setSmsText(e.target.value)} placeholder="Y’ello. Payment of ZMW ..."/><button className="button-primary" disabled={!smsText.trim()||importing||!backendAvailable} onClick={importMessages}>{importing?"Importing…":"Analyse and import"}</button>{!backendAvailable&&<small className="muted-note">Start the local backend to enable SMS imports.</small>}</section>}
    <div className="transaction-toolbar"><label className="table-search"><Icon>⌕</Icon><input placeholder="Search description, category or ID..." value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="filter-pills">{["All","Income","Expenses","Needs review"].map(v=><button key={v} className={filter===v?"filter-pill active":"filter-pill"} onClick={()=>setFilter(v)}>{v}</button>)}</div><button className="button-outline" onClick={()=>setFilter("All")}>↻ Reset</button></div>
    <section className="panel table-panel"><div className="table-title"><div><h2>All transactions</h2><p>{transactions.length} records shown</p></div><Badge tone="success">ZMW ACCOUNT</Badge></div>
      <div className="table-scroll"><table><thead><tr><th>DESCRIPTION</th><th>DATE</th><th>CATEGORY</th><th>ACCOUNT</th><th>AMOUNT</th><th>STATUS</th></tr></thead><tbody>
        {transactions.map(t=><tr key={t.id}><td><div className="table-merchant"><div className="merchant-avatar">{(t.counterparty||"T").slice(0,1).toUpperCase()}</div><div><strong>{t.counterparty||"Unknown"}</strong><small>Ref: {t.id}</small></div></div></td><td>{dateLabel(t.occurredAt)}</td><td><select className="category-select" value={categoryOptions(t).includes(t.category) ? t.category : ""} onChange={e=>onCategory(t,e.target.value)}><option value="" disabled>{t.category || "Select category"}</option>{categoryOptions(t).map(c=><option key={c}>{c}</option>)}</select></td><td><span className="account-chip">{t.provider||"MTN MoMo"}</span></td><td className={t.type==="received"?"positive amount-cell":"amount-cell"}>{t.type==="received"?"+":"−"}{fmt(t.amount)}</td><td><Badge tone={t.status==="Review"?"warning":"success"}>{t.status||"Confirmed"}</Badge></td></tr>)}
        {transactions.length===0&&<tr><td colSpan="6" className="empty-cell">No transactions match these filters.</td></tr>}
      </tbody></table></div>
      <div className="table-footer"><span>Showing {transactions.length} transactions</span><span>Amounts displayed in ZMW</span></div>
    </section>
  </>;
}

function Budgets({ period, setPeriod }) {
  const total= BUDGETS.reduce((s,b)=>s+b.limit,0), spent=BUDGETS.reduce((s,b)=>s+b.spent,0);
  return <>
    <div className="welcome-row"><div><p className="eyebrow">PLAN WITH PURPOSE</p><h1>Your budgets<span>.</span></h1><p className="page-subtitle">Give every kwacha a plan and keep spending on track.</p></div><button className="button-primary" onClick={()=>alert("Budget creation will be connected in the budgets implementation phase.")}>＋ Create budget</button></div>
    <div className="budget-summary-grid"><div className="panel budget-total"><small>Total monthly budget</small><strong>{fmt(total)}</strong><span>Across {BUDGETS.length} categories</span></div><div className="panel budget-total"><small>Spent so far</small><strong>{fmt(spent)}</strong><span className="positive"> {Math.round(spent/total*100)}% of your total budget</span></div><div className="panel budget-total"><small>Remaining</small><strong>{fmt(total-spent)}</strong><span>Available for the rest of the month</span></div></div>
    <section className="panel budget-list-panel"><SectionHeading title="Monthly category limits" sub="Track each category against its limit" action={<select className="select-compact" value={period} onChange={e=>setPeriod(e.target.value)}><option>December 2026</option><option>November 2026</option><option>October 2026</option></select>}/>
      <div className="budget-list">{BUDGETS.map(b=>{const pct=Math.round(b.spent/b.limit*100);return <div className="budget-row" key={b.name}><div className="budget-row-head"><div className="budget-name"><span className={"budget-dot "+b.color}/><strong>{b.name}</strong></div><div><strong>{fmt(b.spent)}</strong><span className="muted-note"> of {fmt(b.limit)}</span></div></div><div className="budget-track"><span className={"budget-fill "+(pct>=90?"over":b.color)} style={{width:Math.min(pct,100)+"%"}}/></div><div className="budget-row-foot"><span>{pct}% used</span><span className={pct>=90?"warning-text":"muted-note"}>{pct>=90?"Almost at limit":fmt(b.limit-b.spent)+" remaining"}</span></div></div>})}</div>
    </section>
  </>;
}

function Wallets() {
  const total=WALLETS.reduce((s,w)=>s+w.balance,0);
  return <>
    <div className="welcome-row"><div><p className="eyebrow">ALL YOUR MONEY, TOGETHER</p><h1>Your wallets<span>.</span></h1><p className="page-subtitle">See what you have across mobile money, banks and cash.</p></div><button className="button-primary" onClick={()=>alert("Wallet setup will be connected in the wallet implementation phase.")}>＋ Add wallet</button></div>
    <div className="wallet-total-card"><div><small>Combined available balance</small><strong>{fmt(total)}</strong><span>Across {WALLETS.length} accounts · Illustrative demo balance</span></div><div className="wallet-total-icon">◈</div></div>
    <div className="wallet-card-grid">{WALLETS.map(w=><article className="panel wallet-card" key={w.name}><div className="wallet-card-top"><div className={"wallet-logo large "+w.color}>{w.short}</div><span className="wallet-menu">•••</span></div><p>{w.name}</p><strong>{fmt(w.balance)}</strong><div className="wallet-card-bottom"><span>{w.number}</span><span className={w.change.startsWith("+")?"positive":"negative"}>{w.change}</span></div></article>)}</div>
    <div className="panel wallet-note"><span className="note-icon">ⓘ</span><p><strong>Wallet balances are a planned feature.</strong> These sample balances demonstrate the intended layout. Real balances will be reconciled from opening balances, imported transactions, transfers and fees; they will not be inferred from spending totals alone.</p></div>
  </>;
}

function Reports({ month, setMonth, summary, usingDemo, summaryError }) {
  const reportReceived = usingDemo ? 2485000 : (summary?.received ?? 0);
  const reportConfirmed = usingDemo ? 1562000 : (summary?.confirmedSpending ?? 0);
  const reportSuggested = usingDemo ? 0 : (summary?.suggestedSpending ?? 0);
  const reportMonths = Array.from({ length: 6 }, (_, index) => shiftMonth(month, -index));
  return <>
    <div className="welcome-row"><div><p className="eyebrow">KNOW YOUR NUMBERS</p><h1>Financial reports<span>.</span></h1><p className="page-subtitle">A clearer picture of your financial habits over time.</p></div><button className="button-outline" onClick={()=>alert("PDF report generation will be added in the reporting phase.")}>⇩ Export report</button></div>
    <div className="report-controls"><div><small>REPORTING PERIOD</small><strong>{monthLabel(month)}</strong></div><select className="select-compact" value={month} onChange={e=>setMonth(e.target.value)}>{reportMonths.map(value=><option key={value} value={value}>{monthLabel(value)}</option>)}</select></div>
    <div className="metric-grid report-metrics"><Metric label="Money received" value={fmt(reportReceived)} note="Selected period" icon="↙" tone="mint" trend="Recorded incoming transactions"/><Metric label="Confirmed spending" value={fmt(reportConfirmed)} note="Selected period" icon="↗" tone="peach" trend="Reviewed payments marked as expenses"/><Metric label="Suggested spending" value={fmt(reportSuggested)} note="Awaiting confirmation" icon="◈" tone="lavender" trend="Not yet confirmed by you"/></div>{summaryError && !usingDemo && <p className="muted-note">Could not load this report: {summaryError}</p>}
    <section className="panel report-chart-panel"><SectionHeading title="Income vs expenses" sub="Six-month trend is illustrative; selected-month totals above come from the API when connected."/><div className="report-bars">{[["Jul",60,42],["Aug",70,50],["Sep",55,39],["Oct",82,57],["Nov",73,51],["Dec",95,62]].map(([m,a,b])=><div className="report-bar-col" key={m}><div className="report-bar-pair"><i style={{height:a+"%"}}/><i style={{height:b+"%"}}/></div><small>{m}</small></div>)}</div><div className="chart-legend"><span><i className="legend-dot income-dot"/>Income</span><span><i className="legend-dot expense-dot"/>Expenses</span></div></section>
    <div className="panel report-insight"><div className="insight-icon">✦</div><div><strong>Your spending insight</strong><p>Groceries and housing make up 53% of this month's illustrative expenditure. Reviewing recurring costs in these categories could help identify savings opportunities.</p></div></div>
  </>;
}

function Settings({ aiEnabled, setAiEnabled, alertsEnabled, setAlertsEnabled, privacyMode, setPrivacyMode, exportCsv }) {
  return <>
    <div className="welcome-row"><div><p className="eyebrow">YOUR SPACE, YOUR RULES</p><h1>Settings<span>.</span></h1><p className="page-subtitle">Manage your preferences, privacy and financial data.</p></div></div>
    <div className="settings-layout">
      <section className="panel settings-panel"><SectionHeading title="Preferences" sub="Personalise your Spendwise experience."/>
        <SettingRow title="AI category suggestions" desc="Allow AI to suggest categories for unfamiliar merchants." checked={aiEnabled} onChange={setAiEnabled}/>
        <SettingRow title="Budget notifications" desc="Get a reminder when a category approaches its monthly limit." checked={alertsEnabled} onChange={setAlertsEnabled}/>
        <SettingRow title="Hide sensitive amounts" desc="Mask balances and transaction amounts when sharing your screen." checked={privacyMode} onChange={setPrivacyMode}/>
      </section>
      <section className="panel settings-panel"><SectionHeading title="Data & privacy" sub="Your financial records should remain yours."/>
        <div className="setting-action"><div><strong>Export transactions</strong><p>Download a CSV copy of your transaction records.</p></div><button className="button-outline" onClick={exportCsv}>Export CSV ↓</button></div>
        <div className="setting-action"><div><strong>Connected accounts</strong><p>Wallet and bank connections will be managed here.</p></div><Badge>Coming soon</Badge></div>
        <div className="setting-action"><div><strong>Account security</strong><p>Sign-in, password and session management.</p></div><Badge>Coming soon</Badge></div>
      </section>
    </div>
  </>;
}

function SettingRow({title,desc,checked,onChange}) {
  return <div className="setting-row"><div><strong>{title}</strong><p>{desc}</p></div><button role="switch" aria-checked={checked} className={"switch "+(checked?"on":"")} onClick={()=>onChange(!checked)}><span/></button></div>;
}
