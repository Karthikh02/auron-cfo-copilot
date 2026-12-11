import AdvancedIntelligencePanel from "./AdvancedIntelligencePanel";
import ManagementIntelligencePanel from "./ManagementIntelligencePanel";
import EnterprisePanel from "./EnterprisePanel";
import AIQuotaBox from "./AIQuotaBox";
import { useQuota } from "./useAIQuota";
import SubscriptionBilling, { PlanGateBanner } from "./SubscriptionBilling";
import { useSubscription } from "./useSubscription";
import { useEffect, useMemo, useRef, useState } from "react";
import { apiRequest } from "../auth/AuthService";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
import OnboardingActionModal from "./OnboardingActionModal";
import "./FinanceModule.css";

const money = (value, currency = "INR") => {
  if (value === null || value === undefined || value === "") return "—";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: currency || "INR",
      maximumFractionDigits: 0,
    }).format(Number(value || 0));
  } catch {
    return `${currency || ""} ${Number(value || 0).toLocaleString("en-IN")}`;
  }
};

const routes = [
  ["/financial-overview", "Financial Overview", "KPIs, trends and financial summaries"],
  ["/bank-accounts", "Bank & Cash Accounts", "Account balances and cash movements"],
  ["/revenue", "Revenue", "Revenue categories, trends and records"],
  ["/expenses", "Expenses", "Operating expenses and categories"],
  ["/receivables", "Receivables", "Customer invoices, receipts and ageing"],
  ["/payables", "Payables", "Supplier bills, payments and ageing"],
  ["/payroll", "Payroll", "Payroll summaries and employee cost analysis"],
  ["/cash-forecast", "Cash Flow Forecast", "7, 30, 60 and 90-day forecasts"],
  ["/budgets", "Budgets", "Create budgets and compare actuals"],
  ["/financial-health", "Financial Health", "Business performance indicators"],
  ["/simulator", "What-if Simulator", "Compare independent financial scenarios"],
  ["/ai-assistant", "AI CFO Assistant", "Ask questions about company finances"],
  ["/alerts", "Alerts", "Financial notifications and attention items"],
  ["/reports", "Reports", "Financial report catalogue and exports"],
  ["/subscription", "Subscription & Billing", "Plan, usage and entitlements"],
  ["/onboarding", "Organisation Onboarding", "Organisation setup checklist"],
  ["/audit-logs", "Audit Logs", "Important activity history"],
  ["/import-preview", "Import Preview", "Preview CSV files before importing"],
];

const seed = {
  "/bank-accounts": [
    { id: 1, name: "Main Bank Account", type: "Bank", currency: "INR", amount: 400000, status: "Active" },
    { id: 2, name: "Office Cash", type: "Cash", currency: "INR", amount: 100000, status: "Active" },
  ],

  "/revenue": [
    { id: 1, name: "Product sales", period: "2026-11", amount: 600000, category: "Sales" },
    { id: 2, name: "Service revenue", period: "2026-11", amount: 300000, category: "Services" },
    { id: 3, name: "Other income", period: "2026-11", amount: 100000, category: "Other income" },
  ],

  "/expenses": [
    { id: 1, name: "Payroll", period: "2026-11", amount: 300000, category: "Salary" },
    { id: 2, name: "Rent & utilities", period: "2026-11", amount: 150000, category: "Office" },
    { id: 3, name: "Software & services", period: "2026-11", amount: 100000, category: "Software" },
  ],

  "/receivables": [
    { id: 1, name: "Aster Technologies", ref: "INV-1042", date: "2026-11-04", due: "2026-11-20", amount: 120000, status: "Due soon" },
    { id: 2, name: "Bluewave Retail", ref: "INV-1038", date: "2026-10-10", due: "2026-10-31", amount: 50000, status: "Overdue" },
    { id: 3, name: "Cedar Services", ref: "INV-1031", date: "2026-09-18", due: "2026-10-18", amount: 30000, status: "Overdue" },
  ],

  "/payables": [
    { id: 1, name: "Northstar Supplies", ref: "BILL-882", date: "2026-11-02", due: "2026-11-22", amount: 60000, status: "Upcoming" },
    { id: 2, name: "Metro Utilities", ref: "BILL-879", date: "2026-10-29", due: "2026-11-15", amount: 25000, status: "Due soon" },
    { id: 3, name: "Cloud Systems", ref: "BILL-870", date: "2026-10-01", due: "2026-10-30", amount: 15000, status: "Overdue" },
  ],

  "/budgets": [
    { id: 1, name: "Office operations", period: "2026-11", department: "Administration", amount: 200000, actual: 180000 },
    { id: 2, name: "Marketing", period: "2026-11", department: "Marketing", amount: 50000, actual: 70000 },
    { id: 3, name: "Payroll", period: "2026-11", department: "HR", amount: 350000, actual: 300000 },
  ],

  "/payroll": [
    { id: 1, name: "Monthly payroll summary", period: "2026-11", headcount: 12, amount: 300000, department: "All departments", status: "Imported summary" },
  ],
};

function useLocalRows(path) {
  const key = `auron_live_${path}`;

  const [rows, setRows] = useState(() => {
    try {
      const value = localStorage.getItem(key);
      return value ? JSON.parse(value) : seed[path] || [];
    } catch {
      return seed[path] || [];
    }
  });

  const save = (next) => {
    setRows(next);

    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // Storage may be disabled.
    }
  };

  return [rows, save];
}

function Head({ title, desc, action }) {
  return (
    <header className="fm-head">
      <div>
        <span className="fm-eyebrow">
          AURON CFO COPILOT · FINANCE WORKSPACE
        </span>
        <h1>{title}</h1>
        <p>{desc}</p>
      </div>
      {action}
    </header>
  );
}

function DemoNote() {
  return (
    <div className="fm-note">
      <b>Live Organisation Workspace</b>
      <span>
        All example figures and local changes on these new screens are
        demonstration data stored in this browser. They are not live company
        financial records.
      </span>
    </div>
  );
}

function Stat({ label, value, note }) {
  return (
    <article className="fm-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {note && <small>{note}</small>}
    </article>
  );
}

function Panel({ title, children, action }) {
  return (
    <section className="fm-panel">
      <div className="fm-panel-head">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function getApiList(data) {
  return Array.isArray(data) ? data : data?.results || [];
}

function getOrganizationId(user) {
  const organization = user?.organizations?.[0];
  return (
    organization?.organization_id ??
    organization?.organization?.id ??
    organization?.id ??
    user?.organization_id ??
    user?.organization?.id ??
    null
  );
}

function useFinanceSnapshot(user) {
  const organizationId = getOrganizationId(user);
  const [transactions, setTransactions] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [openingBalances, setOpeningBalances] = useState([]);
  const [categories, setCategories] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;

    const load = async () => {
      if (!organizationId) {
        setError("Organisation ID is not available for this login.");
        setLoading(false);
        return;
      }

      setLoading(true);
      setError("");

      const requests = await Promise.allSettled([
        apiRequest(`/transactions/?organization_id=${encodeURIComponent(organizationId)}`),
        apiRequest(`/transactions/analytics/?organization_id=${encodeURIComponent(organizationId)}&period=monthly&horizon_days=30`),
        apiRequest("/organizations/bank-accounts/"),
        apiRequest("/organizations/cash-accounts/"),
        apiRequest("/organizations/opening-balances/"),
        apiRequest("/organizations/categories/"),
      ]);

      if (!active) return;

      const [transactionResult, analyticsResult, bankResult, cashResult, openingResult, categoryResult] = requests;
      const failed = requests.filter((result) => result.status === "rejected");

      if (transactionResult.status === "fulfilled") {
        const list = getApiList(transactionResult.value);
        setTransactions(list.filter((item) =>
          !item.organization || String(item.organization) === String(organizationId)
        ));
      } else {
        setTransactions([]);
      }

      if (analyticsResult.status === "fulfilled") setAnalytics(analyticsResult.value);
      else setAnalytics(null);

      const bankAccounts = bankResult.status === "fulfilled" ? getApiList(bankResult.value) : [];
      const cashAccounts = cashResult.status === "fulfilled" ? getApiList(cashResult.value) : [];
      setAccounts([...bankAccounts, ...cashAccounts].filter((item) =>
        !item.organization || String(item.organization) === String(organizationId)
      ));

      setOpeningBalances(openingResult.status === "fulfilled" ? getApiList(openingResult.value) : []);
      setCategories(categoryResult.status === "fulfilled" ? getApiList(categoryResult.value) : []);

      if (failed.length === requests.length) {
        setError(transactionResult.reason?.message || "Unable to load finance data from the backend.");
      } else if (failed.length) {
        setError("Some finance data could not be loaded. Available sections are showing backend records only.");
      }

      setLoading(false);
    };

    load();
    return () => { active = false; };
  }, [organizationId, refreshKey]);

  return {
    organizationId,
    transactions,
    accounts,
    openingBalances,
    categories,
    analytics,
    loading,
    error,
    refreshKey,
    refresh: () => setRefreshKey((value) => value + 1),
  };
}

function accountBalance(account, openingBalances, transactions) {
  const openings = openingBalances
    .filter((item) => String(item.financial_account) === String(account.id))
    .sort((a, b) => String(b.opening_date).localeCompare(String(a.opening_date)));
  const opening = openings[0];
  if (!opening) return null;

  const movement = transactions
    .filter((item) =>
      String(item.financial_account) === String(account.id) &&
      String(item.transaction_date) >= String(opening.opening_date)
    )
    .reduce((total, item) => {
      const amount = Number(item.amount || 0);
      return total + (item.transaction_type === "revenue" ? amount : -amount);
    }, 0);

  return Number(opening.opening_amount || 0) + movement;
}

function BackendUnavailable({ title, desc, reason }) {
  return (
    <>
      <Head title={title} desc={desc} />
      <Panel title="Backend connection not available">
        <p className="fm-muted">
          This section does not currently have a matching backend data API in this project. No sample financial records are displayed here.
        </p>
        {reason && <p className="fm-warning">{reason}</p>}
      </Panel>
    </>
  );
}

function LiveFinanceRegister({ path, title, desc, user }) {
  const navigate = useNavigate();
  const { transactions, accounts, openingBalances, categories, loading, error, refresh } = useFinanceSnapshot(user);
  const [query, setQuery] = useState("");
  const isAccounts = path === "/bank-accounts";
  const type = path === "/revenue" ? "revenue" : "expense";
  const rows = isAccounts
    ? accounts.map((account) => ({
        id: account.id,
        name: account.account_name,
        type: account.account_type === "bank" ? "Bank" : "Cash",
        currency: account.currency,
        opening: openingBalances
          .filter((item) => String(item.financial_account) === String(account.id))
          .sort((a, b) => String(b.opening_date).localeCompare(String(a.opening_date)))[0],
        balance: accountBalance(account, openingBalances, transactions),
        status: account.is_active ? "Active" : "Inactive",
      }))
    : transactions
        .filter((item) => item.transaction_type === type)
        .map((item) => ({
          id: item.id,
          date: item.transaction_date,
          name: item.description,
          category: categories.find((category) => String(category.id) === String(item.category))?.name || "Uncategorised",
          account: accounts.find((account) => String(account.id) === String(item.financial_account))?.account_name || `Account #${item.financial_account}`,
          amount: Number(item.amount || 0),
          currency: item.currency || "INR",
          reference: item.reference_number || "—",
          review: item.review_status || "—",
        }));

  const filtered = rows.filter((row) =>
    Object.values(row).some((value) => String(value ?? "").toLowerCase().includes(query.toLowerCase()))
  );
  const currency = rows[0]?.currency || "INR";
  const total = isAccounts
    ? null
    : filtered.reduce((sum, row) => sum + (row.currency === currency ? row.amount : 0), 0);

  return (
    <>
      <Head
        title={title}
        desc={desc}
        action={
          <div className="fm-row-actions">
            {!isAccounts && <button className="fm-button fm-button-secondary" onClick={() => navigate("/transactions", { state: { user } })}>Manage transactions</button>}
            <button className="fm-button fm-button-secondary" onClick={refresh} disabled={loading}>{loading ? "Refreshing..." : "Refresh"}</button>
            <button className="fm-button fm-button-secondary" onClick={() => exportCSV(`${title.toLowerCase().replaceAll(" ", "-")}.csv`, isAccounts ? ["Account", "Type", "Currency", "Opening date", "Opening balance", "Calculated balance", "Status"] : ["Date", "Description", "Category", "Account", "Amount", "Currency", "Reference", "Review status"], filtered.map((row) => isAccounts ? [row.name, row.type, row.currency, row.opening?.opening_date || "", row.opening?.opening_amount ?? "", row.balance ?? "", row.status] : [row.date, row.name, row.category, row.account, row.amount, row.currency, row.reference, row.review]))}>Export CSV</button>
          </div>
        }
      />

      {error && <p className="fm-warning">{error}</p>}
      <div className="fm-kpi-grid">
        <Stat label="Backend records" value={loading ? "Loading..." : rows.length} note="Fetched from Django API" />
        {!isAccounts && <Stat label="Displayed total" value={loading ? "—" : money(total, currency)} note={`Filtered ${type} records · ${currency}`} />}
        <Stat label="Filtered results" value={filtered.length} note="Current search" />
      </div>

      <Panel title={isAccounts ? "Bank and cash accounts" : `${title} transactions`}>
        <div className="fm-toolbar">
          <input className="fm-search" placeholder="Search backend records..." value={query} onChange={(event) => setQuery(event.target.value)} />
        </div>
        <div className="fm-table-wrap">
          <table className="fm-table">
            <thead>
              <tr>{(isAccounts ? ["Account", "Type", "Currency", "Opening date", "Opening balance", "Calculated balance", "Status"] : ["Date", "Description", "Category", "Account", "Amount", "Currency", "Reference", "Review status"]).map((label) => <th key={label}>{label}</th>)}</tr>
            </thead>
            <tbody>
              {loading ? <tr><td className="fm-empty" colSpan={isAccounts ? 7 : 8}>Loading backend records...</td></tr> : filtered.length ? filtered.map((row) => (
                <tr key={row.id}>
                  {isAccounts ? <>
                    <td>{row.name}</td><td>{row.type}</td><td>{row.currency}</td>
                    <td>{row.opening?.opening_date || "Not set"}</td>
                    <td>{row.opening ? money(row.opening.opening_amount, row.currency) : "Not available"}</td>
                    <td>{row.balance === null ? "Not available" : money(row.balance, row.currency)}</td>
                    <td>{row.status}</td>
                  </> : <>
                    <td>{row.date || "—"}</td><td>{row.name}</td><td>{row.category}</td><td>{row.account}</td>
                    <td>{money(row.amount, row.currency)}</td><td>{row.currency}</td><td>{row.reference}</td><td>{row.review}</td>
                  </>}
                </tr>
              )) : <tr><td className="fm-empty" colSpan={isAccounts ? 7 : 8}>No backend records found.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="fm-muted">These records are read from your authenticated organisation's Django APIs. Add, edit, review or delete revenue and expense transactions from the Transactions workspace.</p>
      </Panel>
    </>
  );
}

function exportCSV(filename, headers, rows) {
  const csv = [headers, ...rows]
    .map((row) =>
      row
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",")
    )
    .join("\r\n");

  const blob = new Blob(["\uFEFF", csv], {
    type: "text/csv;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");

  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}

function getRecentTransactionMovement(transactions) {
  const periods = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

    return {
      key,
      period: date.toLocaleString("en", { month: "short" }),
      total_inflow: 0,
      total_outflow: 0,
    };
  });
  const periodByKey = new Map(periods.map((period) => [period.key, period]));

  transactions.forEach((transaction) => {
    const period = periodByKey.get(String(transaction.transaction_date || "").slice(0, 7));
    const amount = Number(transaction.amount || 0);
    if (!period || !Number.isFinite(amount)) return;

    if (transaction.transaction_type === "revenue") period.total_inflow += amount;
    if (transaction.transaction_type === "expense") period.total_outflow += amount;
  });

  const movement = periods.filter(
    (period) => period.total_inflow > 0 || period.total_outflow > 0
  );

  return movement.map(({ key, ...period }) => ({
    ...period,
    period: `${period.period} '${key.slice(2, 4)}`,
  }));
}

function Overview({ user }) {
  const { organizationId, transactions, accounts, openingBalances, analytics, loading, error, refreshKey, refresh } = useFinanceSnapshot(user);
  const [opsAnalytics, setOpsAnalytics] = useState(null);
  useEffect(() => { let active = true; const q = organizationId ? `?organization_id=${encodeURIComponent(organizationId)}` : ""; apiRequest(`/finance/analytics/${q}`).then((d) => { if (active && d) setOpsAnalytics(d); }).catch(() => {}); return () => { active = false; }; }, [organizationId, refreshKey]);
  const receivablesVal = opsAnalytics?.receivables != null ? Number(opsAnalytics.receivables) : null;
  const payablesVal = opsAnalytics?.payables != null ? Number(opsAnalytics.payables) : null;
  const budgetVal = opsAnalytics?.budget != null ? Number(opsAnalytics.budget) : null;
  const currency = user?.organizations?.[0]?.base_currency || accounts[0]?.currency || "INR";
  const currencyTransactions = transactions.filter((item) => (item.currency || currency) === currency);
  const revenue = currencyTransactions.filter((item) => item.transaction_type === "revenue").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = currencyTransactions.filter((item) => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const actualExpVal = opsAnalytics?.actual_expenses != null ? Number(opsAnalytics.actual_expenses) : expenses;
  const budgetUtilPct = budgetVal && budgetVal > 0 ? (actualExpVal / budgetVal) * 100 : null;
  const activeAccounts = accounts.filter((account) => account.is_active && account.currency === currency);
  const balances = activeAccounts.map((account) => accountBalance(account, openingBalances, transactions));
  const hasCompleteBalances = activeAccounts.length > 0 && balances.every((value) => value !== null);
  const availableCash = hasCompleteBalances ? balances.reduce((sum, value) => sum + value, 0) : null;
  const analyticsMovement = Array.isArray(analytics?.cash_movement)
    ? analytics.cash_movement.slice(-6)
    : [];
  const movement = analyticsMovement.length
    ? analyticsMovement
    : getRecentTransactionMovement(transactions);
  const maxMovement = Math.max(1, ...movement.flatMap((item) => [Number(item.total_inflow || 0), Number(item.total_outflow || 0)]));
  const payrollRatio = analytics?.payroll_ratio?.payroll_ratio_pct;

  return (
    <>
      <Head title="Financial Overview" desc="Live organisation financial records and Data Engineer cash-movement analytics." action={<button className="fm-button fm-button-secondary" onClick={refresh} disabled={loading}>{loading ? "Refreshing..." : "Refresh data"}</button>} />
      {error && <p className="fm-warning">{error}</p>}
      <div className="fm-kpi-grid">
        <Stat label="Available cash" value={loading ? "Loading..." : availableCash === null ? "Not available" : money(availableCash, currency)} note={hasCompleteBalances ? `Opening balances + transactions · ${currency}` : "Opening balance required for every active account"} />
        <Stat label="Total revenue" value={loading ? "Loading..." : money(revenue, currency)} note="From saved revenue transactions" />
        <Stat label="Operating expenses" value={loading ? "Loading..." : money(expenses, currency)} note="From saved expense transactions" />
        <Stat label="Net transaction movement" value={loading ? "Loading..." : money(revenue - expenses, currency)} note="Revenue less expenses · selected currency" />
        <Stat label="Receivables" value={loading && receivablesVal === null ? "Loading..." : receivablesVal === null ? "Not available" : money(receivablesVal, currency)} note="Open receivables from Finance records" />
        <Stat label="Payables" value={loading && payablesVal === null ? "Loading..." : payablesVal === null ? "Not available" : money(payablesVal, currency)} note="Open payables from Finance records" />
        <Stat label="Payroll" value={payrollRatio == null ? "Not available" : `${Number(payrollRatio).toFixed(2)}%`} note="Data Engineer payroll-to-revenue ratio" />
        <Stat label="Budget utilisation" value={budgetUtilPct == null ? (budgetVal === 0 ? "No budget set" : "Not available") : `${budgetUtilPct.toFixed(1)}%`} note={budgetVal && budgetVal > 0 ? `Actual vs ${money(budgetVal, currency)} monthly budget` : "Add a budget record in Finance records"} />
      </div>

      <div className="fm-two-col">
        <Panel title="Revenue and expense trend">
          {movement.length ? (() => {
            const w = 400;
            const h = 175;
            const padX = 24;
            const padY = 28;
            const step = movement.length > 1 ? (w - padX * 2) / (movement.length - 1) : 0;
            const ptsIn = movement.map((item, i) => {
              const x = movement.length === 1 ? w / 2 : padX + i * step;
              const y = h - padY - (Number(item.total_inflow || 0) / (maxMovement || 1)) * (h - padY * 2);
              return [x, y, item];
            });
            const ptsOut = movement.map((item, i) => {
              const x = movement.length === 1 ? w / 2 : padX + i * step;
              const y = h - padY - (Number(item.total_outflow || 0) / (maxMovement || 1)) * (h - padY * 2);
              return [x, y, item];
            });
            const smoothPath = (pts) => {
              if (pts.length === 1) return `M ${pts[0][0] - 40} ${pts[0][1]} Q ${pts[0][0]} ${pts[0][1] - 18}, ${pts[0][0] + 40} ${pts[0][1]}`;
              return pts.reduce((acc, p, i, arr) => {
                if (i === 0) return `M ${p[0]} ${p[1]}`;
                const prev = arr[i - 1];
                const cx = (prev[0] + p[0]) / 2;
                return `${acc} C ${cx} ${prev[1]}, ${cx} ${p[1]}, ${p[0]} ${p[1]}`;
              }, "");
            };
            const lineIn = smoothPath(ptsIn);
            const areaIn = `${lineIn} L ${ptsIn[ptsIn.length - 1][0]} ${h - padY} L ${ptsIn[0][0]} ${h - padY} Z`;
            const lineOut = smoothPath(ptsOut);
            const peak = ptsIn.reduce((best, cur) => (cur[1] < best[1] ? cur : best), ptsIn[0]);
            return (
              <div className="fm-flow-chart">
                <svg viewBox={`0 0 ${w} ${h}`} className="fm-flow-svg" role="img" aria-label="Revenue and expense wave chart">
                  <defs>
                    <linearGradient id="fmInflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#e53935" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#e53935" stopOpacity="0.02" />
                    </linearGradient>
                  </defs>
                  {[0.25, 0.5, 0.75, 1].map((g) => (
                    <line key={g} x1={padX} y1={padY + (h - padY * 2) * (1 - g)} x2={w - padX} y2={padY + (h - padY * 2) * (1 - g)} stroke="#e2e8f0" strokeDasharray="3 3" strokeWidth="1" />
                  ))}
                  <path d={areaIn} fill="url(#fmInflowGrad)" />
                  <path d={lineIn} fill="none" stroke="#e53935" strokeWidth="3" strokeLinecap="round" className="fm-flow-line" />
                  <path d={lineOut} fill="none" stroke="#f59e0b" strokeWidth="2.8" strokeLinecap="round" className="fm-flow-line" />
                  <g transform={`translate(${peak[0]}, ${Math.max(18, peak[1] - 24)})`}>
                    <rect x="-42" y="-12" width="84" height="22" rx="7" fill="#1e293b" />
                    <text x="0" y="3" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontWeight="700">
                      {money(peak[2].total_inflow, currency)}
                    </text>
                  </g>
                  <circle cx={peak[0]} cy={peak[1]} r="5.5" fill="#e53935" stroke="#ffffff" strokeWidth="2" />
                  {ptsIn.map(([x, y, item]) => (
                    <circle key={`in-${item.period}`} cx={x} cy={y} r="4" fill="#e53935" opacity="0.85">
                      <title>{`${item.period} Inflow: ${money(item.total_inflow, currency)}`}</title>
                    </circle>
                  ))}
                  {ptsOut.map(([x, y, item]) => (
                    <circle key={`out-${item.period}`} cx={x} cy={y} r="4" fill="#f59e0b" opacity="0.9">
                      <title>{`${item.period} Outflow: ${money(item.total_outflow, currency)}`}</title>
                    </circle>
                  ))}
                </svg>
                <div className="fm-flow-labels">
                  {movement.map((item) => <small key={item.period}>{item.period}</small>)}
                </div>
                <div className="fm-legend">
                  <span>Inflows</span>
                  <span style={{ color: "#f59e0b" }}>Outflows</span>
                </div>
                {analyticsMovement.length === 0 && (
                  <p className="fm-chart-source">Based on saved transactions from the last six months.</p>
                )}
              </div>
            );
          })() : <p className="fm-empty">No Data Engineer cash-movement periods are available yet.</p>}
        </Panel>
        <Panel title="Data source and coverage">
          <div className="fm-result"><span>Transactions API</span><b>{transactions.length} records</b></div>
          <div className="fm-result"><span>Bank and cash accounts</span><b>{accounts.length} accounts</b></div>
          <div className="fm-result"><span>Opening balance records</span><b>{openingBalances.length}</b></div>
          <div className="fm-result"><span>Data Engineer analytics</span><b>{analytics ? "Connected" : "Unavailable"}</b></div>
          <p className="fm-muted">Cash balances are calculated only for accounts with an opening balance. No currency conversion is performed; the KPI uses the organisation base currency when available, otherwise the first account currency.</p>
        </Panel>
      </div>
    </>
  );
}

function Forecast({ user }) {
  const { organizationId, accounts, openingBalances, transactions, analytics, loading, error, refresh } = useFinanceSnapshot(user);
  const { hasFeature } = useSubscription(organizationId);
  const can6090 = hasFeature("forecast_60_90");
  const [horizonDays, setHorizonDays] = useState(30);
  const [records, setRecords] = useState([]);
  const [recLoading, setRecLoading] = useState(false);
  const [collectionRatePct, setCollectionRatePct] = useState("100");
  const [delayDays, setDelayDays] = useState("0");
  const [payrollChangePct, setPayrollChangePct] = useState("0");
  const [overrideEnabled, setOverrideEnabled] = useState(false);
  const [overrideCash, setOverrideCash] = useState("500000");
  const [overrideCollections, setOverrideCollections] = useState("200000");
  const [overridePayroll, setOverridePayroll] = useState("300000");
  const [overrideSuppliers, setOverrideSuppliers] = useState("100000");
  const [overrideOtherExp, setOverrideOtherExp] = useState("50000");

  useEffect(() => {
    let active = true;
    const loadOps = async () => {
      if (!organizationId) return;
      setRecLoading(true);
      try {
        const data = await apiRequest(
          `/finance/records/?organization_id=${encodeURIComponent(organizationId)}`,
          { headers: { "X-Organisation-ID": String(organizationId) } }
        );
        if (active) setRecords(Array.isArray(data) ? data : data?.results || []);
      } catch {
        if (active) setRecords([]);
      } finally {
        if (active) setRecLoading(false);
      }
    };
    loadOps();
    return () => { active = false; };
  }, [organizationId]);

  const applyDecemberDemo = () => {
    setOverrideEnabled(true);
    setOverrideCash("500000");
    setOverrideCollections("200000");
    setOverridePayroll("300000");
    setOverrideSuppliers("100000");
    setOverrideOtherExp("50000");
    setCollectionRatePct("100");
    setDelayDays("0");
    setPayrollChangePct("0");
    setHorizonDays(30);
  };

  const liveCashTotal = accounts.reduce((sum, acc) => {
    const bal = accountBalance(acc, openingBalances, transactions);
    return sum + (bal == null ? 0 : bal);
  }, 0);

  const openReceivables = records
    .filter((r) => r.record_type === "receivable" && !["paid", "received", "closed"].includes(r.status))
    .reduce((sum, r) => sum + Number(r.outstanding ?? r.amount ?? 0), 0);

  const openPayables = records
    .filter((r) => r.record_type === "payable" && !["paid", "closed"].includes(r.status))
    .reduce((sum, r) => sum + Number(r.outstanding ?? r.amount ?? 0), 0);

  const payrollTotal = records
    .filter((r) => r.record_type === "payroll")
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);

  const scaleFactor = horizonDays / 30;
  const baseOpening = overrideEnabled ? Number(overrideCash || 0) : liveCashTotal;
  const rawCollections = overrideEnabled ? Number(overrideCollections || 0) : openReceivables;
  const rawPayroll = (overrideEnabled ? Number(overridePayroll || 0) : payrollTotal) * scaleFactor;
  const rawSuppliers = (overrideEnabled ? Number(overrideSuppliers || 0) : openPayables) * (horizonDays === 30 ? 1 : scaleFactor);
  const rawOtherExp = (overrideEnabled ? Number(overrideOtherExp || 0) : 0) * scaleFactor;

  const rate = Math.max(0, Number(collectionRatePct || 0)) / 100;
  const delay = Math.max(0, Number(delayDays || 0));
  const payMult = 1 + Number(payrollChangePct || 0) / 100;

  const collectionsDelayedBeyondWindow = delay > horizonDays;
  const effectiveCollections = collectionsDelayedBeyondWindow ? 0 : rawCollections * rate;
  const effectivePayroll = rawPayroll * payMult;
  const totalInflows = effectiveCollections;
  const totalOutflows = effectivePayroll + rawSuppliers + rawOtherExp;
  const closingCash = baseOpening + totalInflows - totalOutflows;

  const midCash = baseOpening + effectiveCollections * 0.5 - rawSuppliers * 0.5 - rawOtherExp * 0.5;
  const afterBillsCash = baseOpening + effectiveCollections * 0.5 - rawSuppliers - rawOtherExp;
  const lowestProjectedCash = Math.min(baseOpening, midCash, afterBillsCash, closingCash);

  const today = new Date();
  const addDaysStr = (d) => {
    const dt = new Date(today.getTime() + d * 86400000);
    return dt.toISOString().slice(0, 10);
  };
  const lowestDate =
    lowestProjectedCash === closingCash
      ? addDaysStr(horizonDays)
      : lowestProjectedCash === afterBillsCash
      ? addDaysStr(Math.max(1, Math.round(horizonDays * 0.7)))
      : lowestProjectedCash === midCash
      ? addDaysStr(Math.max(1, Math.round(horizonDays * 0.5)))
      : addDaysStr(0);

  const attentionDates = [];
  if (lowestProjectedCash < 0 || closingCash < 0) {
    attentionDates.push(`${lowestDate}: Projected cash negative (${money(lowestProjectedCash, "INR")}) - review collections and outflows`);
  }
  if (collectionsDelayedBeyondWindow && rawCollections > 0) {
    attentionDates.push(`${addDaysStr(horizonDays)}: ${money(rawCollections, "INR")} collections delayed past ${horizonDays}-day window`);
  }
  if (!overrideEnabled && payrollTotal === 0) {
    attentionDates.push(`${addDaysStr(Math.min(25, horizonDays))}: No payroll records entered yet - verify upcoming payroll obligation`);
  }
  if (!attentionDates.length) {
    attentionDates.push(`${addDaysStr(horizonDays)}: Monitor collection timing through ${addDaysStr(horizonDays)}`);
  }

  const missingNotes = [];
  if (!overrideEnabled && !accounts.length) missingNotes.push("No bank/cash accounts configured");
  if (!overrideEnabled && payrollTotal === 0) missingNotes.push("No payroll records found");
  if (!overrideEnabled && openReceivables === 0) missingNotes.push("No open receivables found");
  if (!overrideEnabled && openPayables === 0) missingNotes.push("No open payables found");

  const movement = analytics?.cash_movement || [];

  return (
    <>
      <Head
        title="Cash Flow Forecast"
        desc="7, 30, 60 and 90-day cash projections with scenario stress controls."
        action={
          <div className="fm-row-actions">
            <button className="fm-button fm-button-secondary" type="button" onClick={applyDecemberDemo}>
              December Payroll Demo (5L)
            </button>
            <button className="fm-button fm-button-secondary" type="button" onClick={refresh} disabled={loading || recLoading}>
              {loading || recLoading ? "Refreshing..." : "Refresh data"}
            </button>
          </div>
        }
      />

      {error && <p className="fm-warning">{error}</p>}

      <Panel title="Forecast window and scenario controls">
        <div className="fm-toolbar">
          {[7, 30, 60, 90].map((d) => (
            <button
              key={d}
              type="button"
              className={horizonDays === d ? "fm-button" : "fm-button fm-button-secondary"}
              onClick={() => setHorizonDays(d)}
            >
              {d}-day{d > 30 && !can6090 ? " (Growth+)" : ""}
            </button>
          ))}
        </div>
        {horizonDays > 30 && !can6090 && (
          <PlanGateBanner user={user} requiredPlan="growth" featureName={`${horizonDays}-day cash-flow forecast`} compact />
        )}
        <div className="fm-form-grid">
          <label>
            Collection rate (%)
            <input className="fm-search" type="number" min="0" max="200" step="5" value={collectionRatePct} onChange={(e) => setCollectionRatePct(e.target.value)} />
          </label>
          <label>
            Collection delay (days)
            <input className="fm-search" type="number" min="0" max="120" step="1" value={delayDays} onChange={(e) => setDelayDays(e.target.value)} />
          </label>
          <label>
            Payroll change (%)
            <input className="fm-search" type="number" min="-100" max="200" step="5" value={payrollChangePct} onChange={(e) => setPayrollChangePct(e.target.value)} />
          </label>
          <label>
            <input type="checkbox" checked={overrideEnabled} onChange={(e) => setOverrideEnabled(e.target.checked)} /> Use custom / scenario inputs (non-destructive)
          </label>
        </div>
        {overrideEnabled && (
          <div className="fm-form-grid">
            <label>Opening cash (INR)<input className="fm-search" type="number" value={overrideCash} onChange={(e) => setOverrideCash(e.target.value)} /></label>
            <label>Expected collections (INR)<input className="fm-search" type="number" value={overrideCollections} onChange={(e) => setOverrideCollections(e.target.value)} /></label>
            <label>Monthly payroll (INR)<input className="fm-search" type="number" value={overridePayroll} onChange={(e) => setOverridePayroll(e.target.value)} /></label>
            <label>Supplier bills (INR)<input className="fm-search" type="number" value={overrideSuppliers} onChange={(e) => setOverrideSuppliers(e.target.value)} /></label>
            <label>Other expenses (INR)<input className="fm-search" type="number" value={overrideOtherExp} onChange={(e) => setOverrideOtherExp(e.target.value)} /></label>
          </div>
        )}
      </Panel>

      <div className="fm-kpi-grid">
        <Stat label="Opening cash" value={money(baseOpening, "INR")} note={overrideEnabled ? "Scenario / manual input" : "From live accounts"} />
        <Stat label="Total inflows" value={money(totalInflows, "INR")} note={collectionsDelayedBeyondWindow ? "Delayed past window" : `${collectionRatePct}% of expected collections`} />
        <Stat label="Total outflows" value={money(totalOutflows, "INR")} note={`Payroll ${money(effectivePayroll, "INR")} + Bills ${money(rawSuppliers, "INR")} + Other ${money(rawOtherExp, "INR")}`} />
        <Stat label={`${horizonDays}-day closing cash`} value={money(closingCash, "INR")} note="Opening + Inflows - Outflows" />
        <Stat label="Lowest projected cash" value={money(lowestProjectedCash, "INR")} note={`Est. date: ${lowestDate}`} />
      </div>

      <Panel title="Calculation breakdown, dates needing attention and assumptions">
        <div className="fm-result"><span>Formula</span><b>{`${money(baseOpening, "INR")} + ${money(totalInflows, "INR")} - ${money(totalOutflows, "INR")} = ${money(closingCash, "INR")}`}</b></div>
        <div className="fm-result"><span>Dates requiring attention</span><b>{attentionDates.join(" | ")}</b></div>
        <div className="fm-result"><span>Confidence and assumptions</span><b>{`Forecast estimate (${horizonDays}d); collections depend on receipt timing. ${missingNotes.length ? "Missing: " + missingNotes.join(", ") : "Live records loaded."}`}</b></div>
      </Panel>

      <Panel title="Historical cash movement">
        {loading ? <p className="fm-muted">Loading analytics...</p> : movement.length ? (
          <div className="fm-table-wrap"><table className="fm-table"><thead><tr><th>Period</th><th>Total inflow</th><th>Total outflow</th><th>Net cash movement</th><th>Non-operating net</th></tr></thead><tbody>{movement.map((item) => <tr key={item.period}><td>{item.period}</td><td>{item.total_inflow}</td><td>{item.total_outflow}</td><td>{item.net_cash_movement}</td><td>{item.non_operating_net}</td></tr>)}</tbody></table></div>
        ) : <p className="fm-empty">No cash-movement data returned by the backend.</p>}
      </Panel>
    </>
  );
}

function Simulator({ user }) {
  const { organizationId } = useFinanceSnapshot(user);
  const { hasFeature } = useSubscription(organizationId);
  const simulatorAllowed = hasFeature("simulator");
  const [revPct, setRevPct] = useState("10");
  const [expPct, setExpPct] = useState("0");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const runSimulation = async (e) => {
    if (e) e.preventDefault();
    if (!organizationId) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/finance/simulator/?organization_id=${encodeURIComponent(organizationId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Organisation-ID": String(organizationId) },
        body: JSON.stringify({
          organization_id: Number(organizationId),
          revenue_change_pct: Number(revPct || 0),
          expense_change_pct: Number(expPct || 0),
        }),
      });
      setResult(data);
    } catch (err) {
      setError(err?.message || "Could not run simulation.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (organizationId && !result) runSimulation();
  }, [organizationId]);

  return (
    <>
      <Head title="What-if Simulator" desc="Compare current-month baseline vs projected revenue and expense changes." />
      {!simulatorAllowed && (
        <PlanGateBanner user={user} requiredPlan="growth" featureName="What-if Financial Simulator" />
      )}
      {error && <p className="fm-warning">{error}</p>}
      <Panel title="Scenario assumptions">
        <form onSubmit={runSimulation} className="fm-form-grid">
          <label>
            Revenue change (%)
            <input className="fm-search" type="number" step="0.1" min="-500" max="500" value={revPct} onChange={(e) => setRevPct(e.target.value)} />
          </label>
          <label>
            Expense change (%)
            <input className="fm-search" type="number" step="0.1" min="-500" max="500" value={expPct} onChange={(e) => setExpPct(e.target.value)} />
          </label>
          <button className="fm-button" type="submit" disabled={loading}>
            {loading ? "Calculating..." : "Run scenario"}
          </button>
        </form>
      </Panel>
      {result && (
        <>
          <div className="fm-kpi-grid">
            <Stat label="Baseline net income" value={money(result.baseline?.net_income, "INR")} note={`Rev ${money(result.baseline?.revenue, "INR")} - Exp ${money(result.baseline?.expenses, "INR")}`} />
            <Stat label="Scenario net income" value={money(result.scenario?.net_income, "INR")} note={`Rev ${money(result.scenario?.revenue, "INR")} - Exp ${money(result.scenario?.expenses, "INR")}`} />
            <Stat
              label="Net impact"
              value={money(Number(result.scenario?.net_income || 0) - Number(result.baseline?.net_income || 0), "INR")}
              note={`${result.assumptions?.revenue_change_pct ?? 0}% rev / ${result.assumptions?.expense_change_pct ?? 0}% exp`}
            />
          </div>
          {result.note && <p className="fm-muted">{result.note}</p>}
        </>
      )}
    </>
  );
}
function Reports({ user }) {
  const { organizationId } = useFinanceSnapshot(user);
  const { hasFeature } = useSubscription(organizationId);
  const canPdfExcel = hasFeature("pdf_excel_export");
  const reportTypes = [
    {
      key: "all",
      label: "All finance operations records",
      description: "A complete export of your finance records",
    },
    {
      key: "receivable",
      label: "Receivables ageing and invoices",
      description: "Customer invoices, balances and ageing",
    },
    {
      key: "payable",
      label: "Payables ageing and bills",
      description: "Supplier bills, payments and due amounts",
    },
    {
      key: "payroll",
      label: "Payroll cost summary",
      description: "Payroll costs and employee summaries",
    },
    {
      key: "budget",
      label: "Budget versus actual",
      description: "Compare planned budgets with actuals",
    },
  ];
  const [kind, setKind] = useState("all");
  const [format, setFormat] = useState("csv");
  const [period, setPeriod] = useState("");
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const selectedReport =
    reportTypes.find((report) => report.key === kind) || reportTypes[0];

  const downloadReport = async () => {
    if (!organizationId) return;
    setDownloading(true);
    setError("");
    try {
      const base = (import.meta.env.VITE_API_URL || `http://${window.location.hostname}:8000/api`).replace(/\/$/, "");
      const params = new URLSearchParams({ type: kind, format, organization_id: String(organizationId) });
      if (period.trim()) params.set("period", period.trim());
      const res = await fetch(`${base}/finance/reports/export/?${params.toString()}`, {
        credentials: "include",
        headers: { "X-Organisation-ID": String(organizationId) },
      });
      if (!res.ok) {
        let msg = `Export failed (HTTP ${res.status})`;
        try {
          const errJson = await res.json();
          msg = errJson?.error || errJson?.detail || msg;
        } catch {}
        throw new Error(msg);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `auron-${kind}-report.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err?.message || "Could not export report.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <>
      <Head title="Reports" desc="Export live finance records in CSV, Excel, or PDF." />
      <main className="fm-reports-dashboard">
        <section className="fm-reports-overview">
          <div className="fm-reports-overview-copy">
            <span className="fm-reports-eyebrow">REPORTING CENTER</span>
            <h2>Make your finance data easier to act on.</h2>
            <p>
              Select a report, choose a format and export organisation-scoped
              records.
            </p>
          </div>
          <div className="fm-reports-overview-stats">
            <div>
              <strong>{String(reportTypes.length).padStart(2, "0")}</strong>
              <span>REPORT TYPES</span>
            </div>
            <div>
              <strong>{canPdfExcel ? "CSV · XLSX · PDF" : "CSV"}</strong>
              <span>YOUR AVAILABLE FORMATS</span>
            </div>
          </div>
        </section>

        {format !== "csv" && !canPdfExcel && (
          <PlanGateBanner
            user={user}
            requiredPlan="growth"
            featureName="PDF and Excel report exports"
            compact
          />
        )}
        {error && <p className="fm-warning">{error}</p>}

        <div className="fm-reports-export">
          <Panel
            title="Create a report export"
            action={
              <span className="fm-reports-panel-tag">
                {format.toUpperCase()} FORMAT
              </span>
            }
          >
            <p className="fm-reports-helper">
              Customize the data you want to download.
            </p>
            <div className="fm-form-grid fm-reports-form-grid">
              <label>
                Report type
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  {reportTypes.map((report) => (
                    <option key={report.key} value={report.key}>
                      {report.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Export format
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                >
                  <option value="csv">CSV (Starter+)</option>
                  <option value="xlsx">
                    Excel .xlsx {!canPdfExcel ? "(Growth+)" : ""}
                  </option>
                  <option value="pdf">
                    PDF .pdf {!canPdfExcel ? "(Growth+)" : ""}
                  </option>
                </select>
              </label>
              <label>
                Period (optional YYYY-MM)
                <input
                  type="month"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                />
              </label>
            </div>
            <div className="fm-reports-export-footer">
              <div className="fm-reports-selected">
                <span>Selected report</span>
                <strong>{selectedReport.label}</strong>
              </div>
              <button
                className="fm-button fm-reports-download"
                type="button"
                onClick={downloadReport}
                disabled={
                  downloading || (format !== "csv" && !canPdfExcel)
                }
              >
                {downloading
                  ? "Preparing export..."
                  : `Download ${format.toUpperCase()} report`}
                {!downloading && <span aria-hidden="true">↓</span>}
              </button>
            </div>
          </Panel>
        </div>

        <div className="fm-reports-catalogue">
          <Panel
            title="Available report catalogue"
            action={
              <span className="fm-reports-panel-tag">
                {reportTypes.length} REPORTS
              </span>
            }
          >
            <div className="fm-reports-table-wrap">
              <table className="fm-reports-table">
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Report</th>
                    <th scope="col">What it includes</th>
                    <th scope="col">Selection</th>
                  </tr>
                </thead>
                <tbody>
                  {reportTypes.map((report, index) => (
                    <tr
                      key={report.key}
                      className={kind === report.key ? "selected" : ""}
                    >
                      <td className="fm-reports-index">
                        {String(index + 1).padStart(2, "0")}
                      </td>
                      <th scope="row">{report.label}</th>
                      <td className="fm-reports-description">
                        {report.description}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="fm-reports-select"
                          aria-pressed={kind === report.key}
                          onClick={() => setKind(report.key)}
                        >
                          {kind === report.key ? "Selected" : "Choose report"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        </div>
      </main>
    </>
  );
}

function Alerts({ user }) {
  const { organizationId } = useFinanceSnapshot(user);
  const { hasFeature } = useSubscription(organizationId);
  const alertsAllowed = hasFeature("alerts");
  const [alerts, setAlerts] = useState([]);
  const [readIds, setReadIds] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAlerts = async () => {
    if (!organizationId) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(`/finance/alerts/?organization_id=${encodeURIComponent(organizationId)}`, {
        headers: { "X-Organisation-ID": String(organizationId) },
      });
      setAlerts(Array.isArray(data?.alerts) ? data.alerts : []);
    } catch (err) {
      setError(err?.message || "Could not load alerts.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAlerts();
  }, [organizationId]);

  return (
    <>
      <Head
        title="Alerts and Notifications"
        desc="Overdue and upcoming receivable/payable alerts from Django."
        action={
          <button className="fm-button fm-button-secondary" onClick={loadAlerts} disabled={loading}>
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        }
      />
      {!alertsAllowed && (
        <PlanGateBanner user={user} requiredPlan="growth" featureName="Financial Alerts & Notifications" />
      )}
      {error && <p className="fm-warning">{error}</p>}
      <div className="fm-alert-list">
        {loading ? (
          <p className="fm-muted">Loading backend alerts...</p>
        ) : alerts.length ? (
          alerts.map((item) => {
            const isRead = Boolean(readIds[item.id]);
            const cssLevel = item.level === "critical" ? "danger" : item.level || "warning";
            return (
              <article className={`fm-alert ${cssLevel}`} key={item.id}>
                <div>
                  <b>{item.message}</b>
                  <p>{`${item.record_type?.toUpperCase() || "ITEM"} | Due ${item.due_date || "-"} | Outstanding ${money(item.amount, "INR")}`}</p>
                  <small>{isRead ? "Read" : `Unread | ${item.level}`}</small>
                </div>
                <button
                  className="fm-button fm-button-secondary"
                  onClick={() => setReadIds((prev) => ({ ...prev, [item.id]: !isRead }))}
                >
                  {isRead ? "Mark unread" : "Mark read"}
                </button>
              </article>
            );
          })
        ) : (
          <p className="fm-muted">No overdue or due-within-7-days alerts right now.</p>
        )}
      </div>
    </>
  );
}

function Subscription({ user }) {
  const { organizationId } = useFinanceSnapshot(user);
  const activeOrgId = organizationId || getOrganizationId(user);
  return (
    <>
      <Head title="Subscription & Billing" desc="Manage your organisation plan, limits, usage and Razorpay upgrades." />
      <SubscriptionBilling user={user} orgId={activeOrgId} />
    </>
  );
}
function Onboarding({ user }) {
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTask, setActiveTask] = useState(null);
  const [checklistFilter, setChecklistFilter] = useState("all");
  const [checklistSearch, setChecklistSearch] = useState("");

  // Get current organization
  const organization = user?.organizations?.[0];

  const organizationId =
    organization?.organization_id ??
    organization?.organization?.id ??
    organization?.id ??
    user?.organization_id ??
    user?.organization?.id;

  // --------------------------------------------------
  // FETCH ONBOARDING PROGRESS
  // --------------------------------------------------

  const fetchOnboardingProgress = async (showLoading = true) => {
    if (!organizationId) {
      setError("Organisation ID not found.");
      if (showLoading) setLoading(false);
      return null;
    }

    try {
      if (showLoading) setLoading(true);
      setError("");

      const data = await apiRequest(
        `/accounts/onboarding-progress/?organization_id=${encodeURIComponent(
          organizationId
        )}`
      );

      setProgress(data);
      return data;
    } catch (err) {
      setError(
        err.message || "Unable to load onboarding progress."
      );
      return null;
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  // --------------------------------------------------
  // LOAD PROGRESS WHEN COMPONENT OPENS
  // --------------------------------------------------

  useEffect(() => {
    let isMounted = true;

    const loadProgress = async () => {
      if (!organizationId) {
        if (isMounted) {
          setError("Organisation ID not found.");
          setLoading(false);
        }
        return;
      }

      try {
        const data = await apiRequest(
          `/accounts/onboarding-progress/?organization_id=${encodeURIComponent(
            organizationId
          )}`
        );

        if (isMounted) {
          setProgress(data);
          setError("");
        }

      } catch (err) {
        if (isMounted) {
          setError(
            err.message || "Unable to load onboarding progress."
          );
        }

      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadProgress();

    return () => {
      isMounted = false;
    };
  }, [organizationId]);

  // --------------------------------------------------
  // LOADING SCREEN
  // --------------------------------------------------

  if (loading) {
    return (
      <>
        <Head
          title="Organisation Onboarding"
          desc="Track your organisation setup progress."
        />

        <p className="fm-muted">
          Loading onboarding progress...
        </p>
      </>
    );
  }

  // --------------------------------------------------
  // ERROR SCREEN
  // --------------------------------------------------

  if (error && !progress) {
    return (
      <>
        <Head
          title="Organisation Onboarding"
          desc="Track your organisation setup progress."
        />

        <div className="fm-panel">
          <p className="fm-inline-notice">
            {error}
          </p>
        </div>
      </>
    );
  }

  if (!progress) return null;
  const checklist = Array.isArray(progress.checklist) ? progress.checklist : [];
  const completedItems = Number(progress.completed_items) || 0;
  const totalItems = Number(progress.total_items) || checklist.length;
  const pendingItems = Math.max(0, totalItems - completedItems);
  const nextTask = checklist.find((item) => !item.completed);
  const searchQuery = checklistSearch.trim().toLowerCase();
  const filteredChecklist = checklist
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => {
      const matchesFilter =
        checklistFilter === "all" ||
        (checklistFilter === "pending" && !item.completed) ||
        (checklistFilter === "completed" && item.completed);
      const matchesSearch = (item.title || "")
        .toLowerCase()
        .includes(searchQuery);
      return matchesFilter && matchesSearch;
    });
  const completedChecklistItems = checklist.filter(
    (item) => item.completed
  ).length;
  const pendingChecklistItems = checklist.length - completedChecklistItems;
  const progressPercentage = Math.min(
    100,
    Math.max(0, Number(progress.progress_percentage) || 0)
  );

  // --------------------------------------------------
  // MAIN ONBOARDING UI
  // --------------------------------------------------

  return (
    <>
      <Head
        title="Organisation Onboarding"
        desc="Track the key setup information needed before opening the financial workspace."
        action={
          <button
            type="button"
            className="fm-button fm-button-secondary"
            onClick={() => fetchOnboardingProgress()}
            disabled={loading}
          >
            {loading ? "Refreshing..." : "Refresh status"}
          </button>
        }
      />

      <main className="fm-onboarding-dashboard">
        {error && <p className="fm-warning">{error}</p>}

        <section className="fm-onboarding-overview">
          <div className="fm-onboarding-overview-copy">
            <span className="fm-onboarding-eyebrow">WORKSPACE SETUP</span>
            <h2>{progress.organization_name || "Your organisation"}</h2>
            <p>
              Complete these setup steps to get your finance workspace ready.
            </p>
            <span className="fm-onboarding-remaining">
              <i aria-hidden="true" />
              {pendingItems
                ? `${pendingItems} setup ${pendingItems === 1 ? "step" : "steps"} remaining`
                : "All setup steps completed"}
            </span>
          </div>
          <div
            className="fm-onboarding-progress-ring"
            style={{ "--onboarding-progress": `${progressPercentage}%` }}
            role="img"
            aria-label={`${progressPercentage}% of organisation setup complete`}
          >
            <div>
              <strong>{progressPercentage}%</strong>
              <span>complete</span>
            </div>
          </div>
        </section>

        <section className="fm-onboarding-next">
          <div>
            <span className="fm-onboarding-next-eyebrow">
              {nextTask ? "RECOMMENDED NEXT STEP" : "SETUP COMPLETE"}
            </span>
            <h3>
              {nextTask ? nextTask.title : "Your organisation is ready"}
            </h3>
            <p>
              {nextTask
                ? "Continue with this item to move your workspace setup forward."
                : "All checklist items are complete. You can review any step below."}
            </p>
          </div>
          {nextTask && (
            <button
              type="button"
              className="fm-onboarding-next-button"
              onClick={() => setActiveTask(nextTask)}
            >
              Continue setup <span aria-hidden="true">→</span>
            </button>
          )}
        </section>

        <div className="fm-kpi-grid fm-onboarding-kpis">
          <Stat
            label="Completed items"
            value={`${completedItems}/${totalItems}`}
            note="Setup checklist completed"
          />
          <Stat
            label="Pending items"
            value={pendingItems}
            note="Actions still to complete"
          />
          <Stat
            label="Total setup items"
            value={totalItems}
            note="Organisation readiness checklist"
          />
        </div>

        <div className="fm-onboarding-checklist">
          <Panel
            title="Organisation setup checklist"
            action={
              <span className="fm-onboarding-checklist-count">
                {completedItems} of {totalItems} complete
              </span>
            }
          >
            <div className="fm-onboarding-progress-block">
              <div className="fm-progress-label">
                <span>Overall setup progress</span>
                <b>{progressPercentage}%</b>
              </div>

              <div
                className="fm-progress"
                role="progressbar"
                aria-label="Overall setup progress"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progressPercentage}
              >
                <i style={{ width: `${progressPercentage}%` }} />
              </div>
            </div>

            <div className="fm-onboarding-tools">
              <div
                className="fm-onboarding-filters"
                role="group"
                aria-label="Filter setup steps"
              >
                {[
                  {
                    key: "all",
                    label: "All",
                    count: checklist.length,
                  },
                  {
                    key: "pending",
                    label: "To do",
                    count: pendingChecklistItems,
                  },
                  {
                    key: "completed",
                    label: "Completed",
                    count: completedChecklistItems,
                  },
                ].map((filter) => (
                  <button
                    type="button"
                    key={filter.key}
                    className={`fm-onboarding-filter${checklistFilter === filter.key ? " is-active" : ""}`}
                    aria-pressed={checklistFilter === filter.key}
                    onClick={() => setChecklistFilter(filter.key)}
                  >
                    {filter.label}
                    <span>{filter.count}</span>
                  </button>
                ))}
              </div>
              <label className="fm-onboarding-search">
                <input
                  type="search"
                  value={checklistSearch}
                  onChange={(event) => setChecklistSearch(event.target.value)}
                  placeholder="Search setup steps"
                  aria-label="Search setup steps"
                />
              </label>
            </div>

            {filteredChecklist.length ? (
              <div className="fm-onboard-grid">
                {filteredChecklist.map(({ item, index }) => (
                  <div
                    className={`fm-onboard-item${item.completed ? " is-complete" : " is-pending"}`}
                    key={item.key}
                  >
                    <span className="fm-onboard-step">
                      <b>{String(index + 1).padStart(2, "0")}</b>
                      <span className="fm-onboard-title">{item.title}</span>
                    </span>

                    {!item.completed ? (
                      <button
                        type="button"
                        className="fm-button fm-button-secondary fm-onboard-add"
                        onClick={() => setActiveTask(item)}
                      >
                        Add details
                      </button>
                    ) : (
                      <strong className="fm-status-completed">
                        <span aria-hidden="true">✓</span>
                        Completed
                      </strong>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="fm-onboarding-empty">
                <p>No setup steps match your search or filter.</p>
                <button
                  type="button"
                  onClick={() => {
                    setChecklistFilter("all");
                    setChecklistSearch("");
                  }}
                >
                  Show all steps
                </button>
              </div>
            )}
          </Panel>
        </div>
      </main>

      {activeTask && (
        <OnboardingActionModal
          key={activeTask.key}
          task={activeTask}
          user={user}
          onClose={() => setActiveTask(null)}
          onSaved={() => fetchOnboardingProgress(false)}
        />
      )}

    </>
  );
}



/* AUDIT LOGS */

function AuditLogs() {
  const rows = [
    ["2026-11-19 16:20", "Transaction", "Updated transaction description", "Business Owner", "Demo event"],
    ["2026-11-19 15:55", "Transaction", "Marked transaction reviewed", "Business Owner", "Demo event"],
    ["2026-11-19 14:10", "Import", "Uploaded CSV import", "Finance Manager", "Demo event"],
    ["2026-11-18 11:30", "Financial settings", "Updated account settings", "Business Owner", "Demo event"],
  ];

  return (
    <>
      <Head
        title="Audit Logs"
        desc="Review the audit-history fields required for traceability."
      />

      <DemoNote />

      <Panel title="Activity history">
        <div className="fm-table-wrap">
          <table className="fm-table">
            <thead>
              <tr>
                {["Timestamp", "Area", "Action", "Actor", "Source"].map(
                  (item) => (
                    <th key={item}>{item}</th>
                  )
                )}
              </tr>
            </thead>

            <tbody>
              {rows.map((row, index) => (
                <tr key={index}>
                  {row.map((item, columnIndex) => (
                    <td key={columnIndex}>{item}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="fm-muted">
          These are illustrative rows only. A real audit log must load
          immutable, organisation-scoped events from the backend and enforce
          viewer permissions.
        </p>
      </Panel>
    </>
  );
}

/* FINANCIAL HEALTH */

function Health({ user }) {
  const { transactions, accounts, openingBalances, analytics, loading, error, refreshKey, refresh } = useFinanceSnapshot(user);
  const currency = user?.organizations?.[0]?.base_currency || accounts[0]?.currency || "INR";
  const payrollRatio = analytics?.payroll_ratio?.payroll_ratio_pct;
  const balances = accounts.filter((account) => account.is_active && account.currency === currency).map((account) => accountBalance(account, openingBalances, transactions));
  const cashAvailable = balances.length && balances.every((value) => value !== null)
    ? balances.reduce((sum, value) => sum + value, 0)
    : null;

  return (
    <>
      <Head title="Financial Health" desc="Backend-derived indicators based on saved transactions and account opening balances." action={<button className="fm-button fm-button-secondary" onClick={refresh} disabled={loading}>{loading ? "Refreshing..." : "Refresh data"}</button>} />
      {error && <p className="fm-warning">{error}</p>}
      <div className="fm-kpi-grid">
        <Stat label="Cash position" value={loading ? "Loading..." : cashAvailable === null ? "Not available" : money(cashAvailable, currency)} note="Requires opening balances for all active accounts" />
        <Stat label="Payroll / revenue" value={payrollRatio == null ? "Not available" : `${Number(payrollRatio).toFixed(2)}%`} note="Calculated by Data Engineer" />
        <Stat label="Transaction count" value={loading ? "Loading..." : transactions.length} note="Saved organisation transactions" />
        <Stat label="Cash runway" value="Not calculated" note="Dated cash-burn history and obligations required" />
      </div>
      <AdvancedIntelligencePanel orgId={getOrganizationId(user) || organizationId || ""} />
      <ManagementIntelligencePanel organizationId={getOrganizationId(user)} money={money} currency={currency} refreshKey={refreshKey} Panel={Panel} Stat={Stat} />
      <EnterprisePanel organizationId={getOrganizationId(user)} money={money} currency={currency} refreshKey={refreshKey} Panel={Panel} Stat={Stat} />
      <Panel title="Indicator coverage">
        <div className="fm-table-wrap"><table className="fm-table"><thead><tr><th>Indicator</th><th>Current status</th><th>Data requirement</th></tr></thead><tbody>
          <tr><td>Closing cash</td><td>{cashAvailable === null ? "Incomplete" : "Calculated"}</td><td>Opening balance for every active account plus transactions</td></tr>
          <tr><td>Payroll ratio</td><td>{payrollRatio == null ? "Not available" : "Calculated by Data Engineer"}</td><td>Revenue and expense categories containing salary</td></tr>
          <tr><td>Budget variance</td><td>Not connected</td><td>Budget records and actual transactions</td></tr>
          <tr><td>Cash runway</td><td>Not calculated</td><td>Reliable dated cash-burn history</td></tr>
          <tr><td>Revenue growth</td><td>Not calculated</td><td>Comparable reporting periods</td></tr>
        </tbody></table></div>
      </Panel>
    </>
  );
}

/* IMPORT PREVIEW */

function ImportGuide() {
  const [file, setFile] = useState(null);
  const [rows, setRows] = useState([]);
  const [error, setError] = useState("");

  const parse = (selectedFile) => {
    setFile(selectedFile);
    setError("");
    setRows([]);

    if (!selectedFile) return;

    if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
      setError(
        "This frontend preview currently parses CSV files only. XLS/XLSX upload and server-side validation must use the import API."
      );
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      const lines = String(reader.result)
        .split(/\r?\n/)
        .filter(Boolean);

      const parsed = lines
        .slice(0, 21)
        .map((line) =>
          line.split(",").map((value) => value.replace(/^"|"$/g, ""))
        );

      setRows(parsed);
    };

    reader.onerror = () => {
      setError("Could not read this file.");
    };

    reader.readAsText(selectedFile);
  };

  return (
    <>
      <Head
        title="Import Preview Guide"
        desc="Preview CSV headers and sample rows before using the existing import workflow."
      />

      <DemoNote />

      <Panel title="CSV file preview">
        <label className="fm-upload">
          Choose CSV file
          <input
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={(event) => parse(event.target.files?.[0])}
          />
        </label>

        {file && (
          <p className="fm-muted">Selected: {file.name}</p>
        )}

        {error && <p className="fm-inline-notice">{error}</p>}

        {rows.length > 0 && (
          <>
            <div className="fm-table-wrap">
              <table className="fm-table">
                <tbody>
                  {rows.map((row, index) => (
                    <tr key={index}>
                      {row.map((value, columnIndex) =>
                        index === 0 ? (
                          <th key={columnIndex}>{value}</th>
                        ) : (
                          <td key={columnIndex}>{value}</td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="fm-muted">
              Showing at most 20 data rows. This browser preview does not map
              columns, validate organisation/account ownership, detect
              duplicates or save transactions.
            </p>
          </>
        )}
      </Panel>
    </>
  );
}

function FinanceOpsRegister({ path, title, desc, user }) {
  const { organizationId } = useFinanceSnapshot(user);
  const typeMap = { "/receivables": "receivable", "/payables": "payable", "/payroll": "payroll", "/budgets": "budget" };
  const recordType = typeMap[path];
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ name: "", reference: "", document_date: "", due_date: "", period: new Date().toISOString().slice(0, 7), department: "", category: "", amount: "", paid_amount: "0", headcount: "0", status: "open" });

  const loadRecords = async () => {
    if (!organizationId) return;
    setLoading(true);
    setError("");
    try {
      const data = await apiRequest(
        `/finance/records/?type=${encodeURIComponent(recordType)}&organization_id=${encodeURIComponent(organizationId)}`,
        { headers: { "X-Organisation-ID": String(organizationId) } }
      );
      setRows(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      setError(err?.message || "Could not load records.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [organizationId, recordType]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!organizationId || !form.name.trim() || form.amount === "") return;
    setSaving(true);
    setError("");
    try {
      await apiRequest(`/finance/records/?organization_id=${encodeURIComponent(organizationId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Organisation-ID": String(organizationId) },
        body: JSON.stringify({
          organization: Number(organizationId),
          record_type: recordType,
          name: form.name.trim(),
          reference: form.reference.trim(),
          document_date: form.document_date || null,
          due_date: form.due_date || null,
          period: form.period.trim(),
          department: form.department.trim(),
          category: form.category.trim(),
          amount: form.amount,
          paid_amount: recordType === "receivable" || recordType === "payable" ? (form.paid_amount || "0") : "0",
          headcount: recordType === "payroll" ? Number(form.headcount || 0) : 0,
          status: form.status,
        }),
      });
      setForm((prev) => ({ ...prev, name: "", reference: "", amount: "", paid_amount: "0", headcount: "0" }));
      await loadRecords();
    } catch (err) {
      setError(err?.message || "Could not save record.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!organizationId) return;
    try {
      await apiRequest(`/finance/records/${id}/?organization_id=${encodeURIComponent(organizationId)}`, {
        method: "DELETE",
        headers: { "X-Organisation-ID": String(organizationId) },
      });
      await loadRecords();
    } catch (err) {
      setError(err?.message || "Could not delete record.");
    }
  };

  const filtered = rows.filter((r) =>
    Object.values(r).some((v) => String(v ?? "").toLowerCase().includes(query.toLowerCase()))
  );
  const totalAmount = filtered.reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const totalOutstanding = filtered.reduce((sum, r) => sum + Number(r.outstanding || 0), 0);

  return (
    <>
      <Head
        title={title}
        desc={desc}
        action={
          <div className="fm-row-actions">
            <button className="fm-button fm-button-secondary" onClick={loadRecords} disabled={loading}>
              {loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>
        }
      />
      {error && <p className="fm-warning">{error}</p>}
      <div className="fm-kpi-grid">
        <Stat label="Backend records" value={loading ? "Loading..." : rows.length} note="Fetched from Django API" />
        <Stat label="Total amount" value={loading ? "-" : money(totalAmount, "INR")} note={`Filtered ${recordType} records`} />
        {(recordType === "receivable" || recordType === "payable") && (
          <Stat label="Total outstanding" value={loading ? "-" : money(totalOutstanding, "INR")} note="Unpaid balance" />
        )}
      </div>
      <Panel title={`Add ${title} record`}>
        <form onSubmit={handleCreate} className="fm-form-grid">
          <input className="fm-search" placeholder="Name / Party / Title *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className="fm-search" placeholder="Reference" value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} />
          <input className="fm-search" type="number" step="0.01" placeholder="Amount *" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          {(recordType === "receivable" || recordType === "payable") && (
            <>
              <input className="fm-search" type="number" step="0.01" placeholder="Paid amount" value={form.paid_amount} onChange={(e) => setForm({ ...form, paid_amount: e.target.value })} />
              <input className="fm-search" type="date" value={form.document_date} onChange={(e) => setForm({ ...form, document_date: e.target.value })} />
              <input className="fm-search" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} />
            </>
          )}
          {(recordType === "payroll" || recordType === "budget") && (
            <>
              <input className="fm-search" placeholder="Period (YYYY-MM)" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} />
              <input className="fm-search" placeholder="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </>
          )}
          {recordType === "budget" && (
            <input className="fm-search" placeholder="Category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
          )}
          {recordType === "payroll" && (
            <input className="fm-search" type="number" placeholder="Headcount" value={form.headcount} onChange={(e) => setForm({ ...form, headcount: e.target.value })} />
          )}
          <select className="fm-search" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
            <option value="open">Open</option>
            <option value="part_paid">Part paid</option>
            <option value="paid">Paid</option>
            <option value="received">Received</option>
            <option value="overdue">Overdue</option>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
          </select>
          <button className="fm-button" type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save record"}
          </button>
        </form>
      </Panel>
      <Panel title={`${title} records`}>
        <div className="fm-toolbar">
          <input className="fm-search" placeholder="Search records..." value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <div className="fm-table-wrap">
          <table className="fm-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Reference</th>
                <th>{recordType === "receivable" || recordType === "payable" ? "Due date" : "Period / Dept"}</th>
                <th>Amount</th>
                <th>{recordType === "budget" ? "Actual" : recordType === "payroll" ? "Headcount" : "Outstanding"}</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="fm-empty" colSpan={7}>Loading backend records...</td></tr>
              ) : filtered.length ? (
                filtered.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.reference || "-"}</td>
                    <td>{recordType === "receivable" || recordType === "payable" ? (row.due_date || "-") : `${row.period || "-"}${row.department ? ` - ${row.department}` : ""}`}</td>
                    <td>{money(row.amount, "INR")}</td>
                    <td>{recordType === "budget" ? (row.actual == null ? "-" : money(row.actual, "INR")) : recordType === "payroll" ? row.headcount : money(row.outstanding, "INR")}</td>
                    <td>{row.status}</td>
                    <td>
                      <button className="fm-button fm-button-secondary" type="button" onClick={() => handleDelete(row.id)}>Delete</button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr><td className="fm-empty" colSpan={7}>No records found. Add one above.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </Panel>
    </>
  );
}

/* ROUTE CONTENT */

function Assistant({ user }) {
  const [q, setQ] = useState("");
  const [history, setHistory] = useState([]);
  const historyRef = useRef(null);
  const historyIdRef = useRef(0);
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastQuestion, setLastQuestion] = useState("");
  const [orgIdState, setOrgIdState] = useState(null);
  const pickOrg = (candidate) => {
    const organization =
      candidate?.organizations?.[0] ??
      candidate?.organisations?.[0] ??
      candidate?.memberships?.[0];
    const id =
      organization?.organization_id ??
      organization?.organisation_id ??
      organization?.organization?.id ??
      organization?.id ??
      candidate?.organization_id ??
      candidate?.organisation_id ??
      candidate?.organization?.id;

    return id === null || id === undefined || id === ""
      ? null
      : String(id);
  };
  const activeOrgId = pickOrg(user) || orgIdState;
  const {
    quota,
    quotaLoading,
    upgradeRequired,
    setUpgradeRequired,
    quotaError,
    setQuotaError,
    refreshQuota,
  } = useQuota(activeOrgId);

  useEffect(() => {
    if (historyRef.current) historyRef.current.scrollTop = 0;
  }, [history.length]);

  const addHistoryItem = (item) => {
    const id = ++historyIdRef.current;
    setHistory((current) => [{ ...item, id }, ...current]);
  };

  const resolveOrgId = async () => {
    const organizationId = pickOrg(user) || orgIdState;
    if (organizationId) return organizationId;

    const profile = await apiRequest("/accounts/profile/");
    const profileUser = profile?.user ?? profile;
    const resolvedId =
      pickOrg(profileUser) ||
      (profile?.organizations?.[0]?.id
        ? String(profile.organizations[0].id)
        : null);

    if (!resolvedId) {
      throw new Error(
        "Organization ID is missing. Please select an active organization and try again."
      );
    }

    setOrgIdState(resolvedId);
    return resolvedId;
  };

  const extractReply = (data) => {
    if (!data) return "No response received from AI CFO Assistant.";
    if (Array.isArray(data.messages)) {
      const assistantMessages = data.messages.filter(
        (message) => message.sender === "assistant"
      );
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      if (lastMessage?.content) return lastMessage.content;
    }
    return data.answer || data.content || data.reply || "Response received.";
  };

  const extractSources = (data) => {
    if (Array.isArray(data?.messages)) {
      const assistantMessages = data.messages.filter(
        (message) => message.sender === "assistant"
      );
      const lastMessage = assistantMessages[assistantMessages.length - 1];
      if (Array.isArray(lastMessage?.source_references)) {
        return lastMessage.source_references;
      }
    }
    return Array.isArray(data?.source_references)
      ? data.source_references
      : [];
  };

  const send = async (presetQuestion) => {
    const promptText =
      (typeof presetQuestion === "string" ? presetQuestion : q).trim();
    if (!promptText || loading) return;

    setLoading(true);
    if (typeof presetQuestion !== "string") setQ("");

    try {
      const organizationId = await resolveOrgId();
      const data = await apiRequest("/ai/ask/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Organisation-ID": organizationId,
        },
        body: JSON.stringify({
          question: promptText,
          ...(conversationId ? { conversation_id: conversationId } : {}),
        }),
      });

      if (data?.id) setConversationId(data.id);
      setUpgradeRequired(false);
      setQuotaError("");
      await refreshQuota();
      addHistoryItem({
        q: promptText,
        answer: extractReply(data),
        sources: extractSources(data),
      });
    } catch (error) {
      const errorMessage =
        error.message || "Unable to reach AI CFO Assistant endpoint.";

      if (
        error.status === 402 ||
        /Free limit of \d+ questions reached/i.test(errorMessage)
      ) {
        setLastQuestion(promptText);
        setUpgradeRequired(true);
        setQuotaError(errorMessage);
        await refreshQuota();
      } else {
        addHistoryItem({ q: promptText, answer: errorMessage, sources: [] });
      }
    } finally {
      setLoading(false);
    }
  };

  const suggestedQuestions = [
    "What is our current cash position?",
    "What is the opening cash position?",
    "How much is required for December payroll?",
    "What other payments are expected?",
    "How much customer collection is expected?",
    "What will the projected closing balance be?",
    "What happens if customer collections are delayed?",
    "What happens if collections are only 50% of expected?",
    "What happens if payroll increases by 10%?",
    "What is the lowest projected cash balance?",
    "Which dates require management attention?",
  ];

  return (
    <>
      <Head
        title="AI CFO Assistant"
        desc="Ask financial questions with answers grounded in authorised company data."
      />
      <Panel title="Financial decision support">
        <AIQuotaBox
          orgId={activeOrgId}
          userEmail={user?.email || ""}
          quota={quota}
          quotaLoading={quotaLoading}
          upgradeRequired={upgradeRequired}
          quotaError={quotaError}
          onCloseUpgrade={() => setUpgradeRequired(false)}
          onUpgraded={refreshQuota}
          onRetry={() => (lastQuestion ? send(lastQuestion) : null)}
        />
        <div className="fm-chat-intro">
          <div className="fm-chat-icon">AI</div>
          <div>
            <b>Auron CFO Copilot</b>
            <p>Live forecast, payroll affordability, and cash scenario answers</p>
          </div>
        </div>
        <div className="fm-prompts">
          {suggestedQuestions.map((question) => (
            <button
              key={question}
              type="button"
              disabled={loading}
              onClick={() => {
                setQ(question);
                send(question);
              }}
            >
              {question}
            </button>
          ))}
        </div>
        <div className="fm-chat-history" ref={historyRef} aria-live="polite">
          {history.map((item) => (
            <div className="fm-message" key={item.id}>
              <b>You</b>
              <p>{item.q}</p>
              <b>Auron CFO Copilot</b>
              <p style={{ whiteSpace: "pre-line" }}>{item.answer}</p>
              {item.sources?.length > 0 && (
                <small>
                  Sources:{" "}
                  {item.sources
                    .map((source) => source.reference_label || source.source_type)
                    .join(", ")}
                </small>
              )}
            </div>
          ))}
        </div>
        <div className="fm-chat-input">
          <input
            value={q}
            disabled={loading}
            onChange={(event) => setQ(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && send()}
            placeholder="Ask a financial question..."
          />
          <button
            type="button"
            className="fm-button"
            disabled={loading}
            onClick={() => send()}
          >
            {loading ? "Asking..." : "Send"}
          </button>
        </div>
      </Panel>
    </>
  );
}

function Content({ path, user }) {
  const route = routes.find((item) => item[0] === path) || routes[0];

  if (path === "/financial-overview") return <Overview user={user} />;
  if (path === "/cash-forecast") return <Forecast user={user} />;
  if (path === "/simulator") return <Simulator user={user} />;
  if (path === "/ai-assistant") return <Assistant user={user} />;
  if (path === "/reports") return <Reports user={user} />;
  if (path === "/alerts") return <Alerts user={user} />;
  if (path === "/subscription") return <Subscription user={user} />;
  if (path === "/onboarding") return <Onboarding user={user} />;
  if (path === "/audit-logs") return <AuditLogs />;
  if (path === "/financial-health") return <Health user={user} />;
  if (path === "/import-preview") return <ImportGuide />;

  if (["/bank-accounts", "/revenue", "/expenses"].includes(path)) {
    return <LiveFinanceRegister path={path} title={route[1]} desc={route[2]} user={user} />;
  }

  if (["/receivables", "/payables", "/payroll", "/budgets"].includes(path)) {
    return <FinanceOpsRegister path={path} title={route[1]} desc={route[2]} user={user} />;
  }

  return <BackendUnavailable title={route[1]} desc={route[2]} />;
}

/* MAIN FINANCE MODULE */

export default function FinanceModule() {
  const location = useLocation();
  const navigate = useNavigate();

  const user = location.state?.user;

  const role =
    user?.organizations?.[0]?.role?.toLowerCase() || "";

  // Restrict payroll access based on the logged-in user's role.
  if (
    location.pathname === "/payroll" &&
    ![
      "business owner",
      "cfo / finance head",
      "finance manager",
    ].includes(role)
  ) {
    return (
      <div className="fm-auth-required">
        <h2>Payroll access restricted</h2>
        <p>
          Your current role is not authorised to view payroll summaries.
        </p>

        <button
          className="fm-button"
          onClick={() => navigate("/dashboard")}
        >
          Return to dashboard
        </button>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="fm-auth-required">
        <h2>Login required</h2>

        <button
          className="fm-button"
          onClick={() => navigate("/", { replace: true })}
        >
          Go to login
        </button>
      </div>
    );
  }

  return (
    <MainLayout
      user={user}
      onLogout={() => navigate("/", { replace: true })}
    >
      <div className="finance-module-page">
        <Content
          path={location.pathname}
          user={user}
        />
      </div>
    </MainLayout>
  );
}
