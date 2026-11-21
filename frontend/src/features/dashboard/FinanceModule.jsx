<<<<<<< HEAD

// import { useEffect, useMemo, useState } from "react";
// import { apiRequest } from "../auth/AuthService";
// import { useLocation, useNavigate } from "react-router-dom";
// import MainLayout from "../../components/layout/MainLayout";
// import "./FinanceModule.css";

// const money = (v) =>
//   new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 0,
//   }).format(Number(v || 0));

// const DEMO = {
//   cash: 500000,
//   revenue: 1000000,
//   expenses: 550000,
//   receivables: 200000,
//   payables: 100000,
//   payroll: 300000,
//   budget: 600000,
//   actual: 550000,
// };

// const routes = [
//   ["/financial-overview", "Financial Overview", "KPIs, trends and financial summaries"],
//   ["/bank-accounts", "Bank & Cash Accounts", "Account balances and cash movements"],
//   ["/revenue", "Revenue", "Revenue categories, trends and records"],
//   ["/expenses", "Expenses", "Operating expenses and categories"],
//   ["/receivables", "Receivables", "Customer invoices, receipts and ageing"],
//   ["/payables", "Payables", "Supplier bills, payments and ageing"],
//   ["/payroll", "Payroll", "Payroll summaries and employee cost analysis"],
//   ["/cash-forecast", "Cash Flow Forecast", "7, 30, 60 and 90-day forecasts"],
//   ["/budgets", "Budgets", "Create budgets and compare actuals"],
//   ["/financial-health", "Financial Health", "Business performance indicators"],
//   ["/simulator", "What-if Simulator", "Compare independent financial scenarios"],
//   ["/ai-assistant", "AI CFO Assistant", "Ask questions about company finances"],
//   ["/alerts", "Alerts", "Financial notifications and attention items"],
//   ["/reports", "Reports", "Financial report catalogue and exports"],
//   ["/subscription", "Subscription & Billing", "Plan, usage and entitlements"],
//   ["/onboarding", "Organisation Onboarding", "Organisation setup checklist"],
//   ["/audit-logs", "Audit Logs", "Important activity history"],
//   ["/import-preview", "Import Preview", "Preview CSV files before importing"],
// ];

// const seed = {
//   "/bank-accounts": [
//     { id: 1, name: "Main Bank Account", type: "Bank", currency: "INR", amount: 400000, status: "Active" },
//     { id: 2, name: "Office Cash", type: "Cash", currency: "INR", amount: 100000, status: "Active" },
//   ],

//   "/revenue": [
//     { id: 1, name: "Product sales", period: "2026-11", amount: 600000, category: "Sales" },
//     { id: 2, name: "Service revenue", period: "2026-11", amount: 300000, category: "Services" },
//     { id: 3, name: "Other income", period: "2026-11", amount: 100000, category: "Other income" },
//   ],

//   "/expenses": [
//     { id: 1, name: "Payroll", period: "2026-11", amount: 300000, category: "Salary" },
//     { id: 2, name: "Rent & utilities", period: "2026-11", amount: 150000, category: "Office" },
//     { id: 3, name: "Software & services", period: "2026-11", amount: 100000, category: "Software" },
//   ],

//   "/receivables": [
//     { id: 1, name: "Aster Technologies", ref: "INV-1042", date: "2026-11-04", due: "2026-11-20", amount: 120000, status: "Due soon" },
//     { id: 2, name: "Bluewave Retail", ref: "INV-1038", date: "2026-10-10", due: "2026-10-31", amount: 50000, status: "Overdue" },
//     { id: 3, name: "Cedar Services", ref: "INV-1031", date: "2026-09-18", due: "2026-10-18", amount: 30000, status: "Overdue" },
//   ],

//   "/payables": [
//     { id: 1, name: "Northstar Supplies", ref: "BILL-882", date: "2026-11-02", due: "2026-11-22", amount: 60000, status: "Upcoming" },
//     { id: 2, name: "Metro Utilities", ref: "BILL-879", date: "2026-10-29", due: "2026-11-15", amount: 25000, status: "Due soon" },
//     { id: 3, name: "Cloud Systems", ref: "BILL-870", date: "2026-10-01", due: "2026-10-30", amount: 15000, status: "Overdue" },
//   ],

//   "/budgets": [
//     { id: 1, name: "Office operations", period: "2026-11", department: "Administration", amount: 200000, actual: 180000 },
//     { id: 2, name: "Marketing", period: "2026-11", department: "Marketing", amount: 50000, actual: 70000 },
//     { id: 3, name: "Payroll", period: "2026-11", department: "HR", amount: 350000, actual: 300000 },
//   ],

//   "/payroll": [
//     { id: 1, name: "Monthly payroll summary", period: "2026-11", headcount: 12, amount: 300000, department: "All departments", status: "Imported summary" },
//   ],
// };

// function useLocalRows(path) {
//   const key = `auron_demo_${path}`;

//   const [rows, setRows] = useState(() => {
//     try {
//       const value = localStorage.getItem(key);
//       return value ? JSON.parse(value) : seed[path] || [];
//     } catch {
//       return seed[path] || [];
//     }
//   });

//   const save = (next) => {
//     setRows(next);

//     try {
//       localStorage.setItem(key, JSON.stringify(next));
//     } catch {
//       // Storage may be disabled.
//     }
//   };

//   return [rows, save];
// }

// function Head({ title, desc, action }) {
//   return (
//     <header className="fm-head">
//       <div>
//         <span className="fm-eyebrow">
//           AURON CFO COPILOT · FINANCE WORKSPACE
//         </span>
//         <h1>{title}</h1>
//         <p>{desc}</p>
//       </div>
//       {action}
//     </header>
//   );
// }

// function DemoNote() {
//   return (
//     <div className="fm-note">
//       <b>Demo workspace</b>
//       <span>
//         All example figures and local changes on these new screens are
//         demonstration data stored in this browser. They are not live company
//         financial records.
//       </span>
//     </div>
//   );
// }

// function Stat({ label, value, note }) {
//   return (
//     <article className="fm-stat">
//       <span>{label}</span>
//       <strong>{value}</strong>
//       {note && <small>{note}</small>}
//     </article>
//   );
// }

// function Panel({ title, children, action }) {
//   return (
//     <section className="fm-panel">
//       <div className="fm-panel-head">
//         <h2>{title}</h2>
//         {action}
//       </div>
//       {children}
//     </section>
//   );
// }

// function exportCSV(filename, headers, rows) {
//   const csv = [headers, ...rows]
//     .map((row) =>
//       row
//         .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
//         .join(",")
//     )
//     .join("\r\n");

//   const blob = new Blob(["\uFEFF", csv], {
//     type: "text/csv;charset=utf-8",
//   });

//   const url = URL.createObjectURL(blob);
//   const a = document.createElement("a");

//   a.href = url;
//   a.download = filename;
//   a.click();

//   URL.revokeObjectURL(url);
// }

// function DataWorkspace({ path, title, desc }) {
//   const [rows, setRows] = useLocalRows(path);
//   const [query, setQuery] = useState("");
//   const [status, setStatus] = useState("All");
//   const [editing, setEditing] = useState(null);
//   const [form, setForm] = useState({});
//   const [notice, setNotice] = useState("");

//   const isBudget = path === "/budgets";
//   const isPayroll = path === "/payroll";
//   const isAccount = path === "/bank-accounts";
//   const isMoneyFlow = path === "/revenue" || path === "/expenses";

//   const columns = isBudget
//     ? ["name", "period", "department", "amount", "actual"]
//     : isPayroll
//       ? ["name", "period", "headcount", "department", "amount", "status"]
//       : isAccount
//         ? ["name", "type", "currency", "amount", "status"]
//         : isMoneyFlow
//           ? ["name", "period", "amount", "category"]
//           : ["name", "ref", "date", "due", "amount", "status"];

//   const labels = {
//     name: isAccount
//       ? "Account name"
//       : isBudget
//         ? "Budget name"
//         : isPayroll
//           ? "Summary name"
//           : isMoneyFlow
//             ? "Description"
//             : path === "/receivables"
//               ? "Customer"
//               : "Supplier",
//     period: "Period",
//     department: "Department",
//     amount: "Amount (₹)",
//     actual: "Actual spend (₹)",
//     headcount: "Headcount",
//     type: "Account type",
//     currency: "Currency",
//     category: "Category",
//     ref: "Reference",
//     date: "Document date",
//     due: "Due date",
//     status: "Status",
//   };

//   const filtered = useMemo(
//     () =>
//       rows.filter(
//         (row) =>
//           columns.some((column) =>
//             String(row[column] ?? "").toLowerCase().includes(query.toLowerCase())
//           ) &&
//           (status === "All" || row.status === status)
//       ),
//     [rows, columns, query, status]
//   );

//   const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
//   const actual = rows.reduce((sum, row) => sum + Number(row.actual || 0), 0);

//   const open = (row = null) => {
//     setEditing(row?.id ?? "new");

//     setForm(
//       row
//         ? { ...row }
//         : {
//             name: "",
//             period: "2026-11",
//             department: "",
//             amount: "",
//             actual: "",
//             headcount: "",
//             type: "Bank",
//             currency: "INR",
//             category: "",
//             ref: "",
//             date: "2026-11-20",
//             due: "2026-11-30",
//             status: isBudget
//               ? "Active"
//               : isPayroll
//                 ? "Imported summary"
//                 : "Pending",
//           }
//     );

//     setNotice("");
//   };

//   const change = (key, value) => {
//     setForm((current) => ({ ...current, [key]: value }));
//   };

//   const save = () => {
//     if (
//       !form.name?.trim() ||
//       Number(form.amount) < 0 ||
//       form.amount === ""
//     ) {
//       setNotice("Enter a name/description and a valid amount.");
//       return;
//     }

//     const next =
//       editing === "new"
//         ? [
//             ...rows,
//             {
//               ...form,
//               id: Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1,
//             },
//           ]
//         : rows.map((row) =>
//             row.id === editing ? { ...form, id: editing } : row
//           );

//     setRows(next);
//     setEditing(null);
//     setNotice("Saved in this browser's demo workspace.");
//   };

//   const remove = (id) => {
//     if (window.confirm("Delete this demo record?")) {
//       setRows(rows.filter((row) => row.id !== id));
//       setNotice("Demo record deleted.");
//     }
//   };

//   const tableHeaders = columns.map((column) => labels[column]);

//   return (
//     <>
//       <Head
//         title={title}
//         desc={desc}
//         action={
//           <button
//             className="fm-button fm-button-secondary"
//             onClick={() =>
//               exportCSV(
//                 `${title.toLowerCase().replaceAll(" ", "-")}-demo.csv`,
//                 tableHeaders,
//                 filtered.map((row) =>
//                   columns.map((column) =>
//                     column === "amount" || column === "actual"
//                       ? Number(row[column] || 0)
//                       : row[column]
//                   )
//                 )
//               )
//             }
//           >
//             Export CSV
//           </button>
//         }
//       />

//       <DemoNote />

//       <div className="fm-kpi-grid">
//         <Stat
//           label="Records"
//           value={rows.length}
//           note="In browser demo workspace"
//         />

//         <Stat
//           label={
//             isMoneyFlow
//               ? "Total amount"
//               : isBudget
//                 ? "Budget total"
//                 : isPayroll
//                   ? "Payroll total"
//                   : "Total value"
//           }
//           value={money(total)}
//           note="Illustrative records"
//         />

//         {isBudget && (
//           <Stat
//             label="Actual spend"
//             value={money(actual)}
//             note="Illustrative records"
//           />
//         )}

//         <Stat
//           label="Filtered results"
//           value={filtered.length}
//           note="Current search/filter"
//         />
//       </div>

//       <Panel
//         title={`${title} register`}
//         action={
//           <button className="fm-button" onClick={() => open()}>
//             {isBudget
//               ? "+ Create budget"
//               : isPayroll
//                 ? "+ Add summary"
//                 : "+ Add record"}
//           </button>
//         }
//       >
//         <div className="fm-toolbar">
//           <input
//             className="fm-search"
//             placeholder="Search records..."
//             value={query}
//             onChange={(event) => setQuery(event.target.value)}
//           />

//           {columns.includes("status") && (
//             <select
//               value={status}
//               onChange={(event) => setStatus(event.target.value)}
//             >
//               <option>All</option>
//               {[...new Set(rows.map((row) => row.status).filter(Boolean))].map(
//                 (item) => (
//                   <option key={item}>{item}</option>
//                 )
//               )}
//             </select>
//           )}
//         </div>

//         <div className="fm-table-wrap">
//           <table className="fm-table">
//             <thead>
//               <tr>
//                 {tableHeaders.map((header) => (
//                   <th key={header}>{header}</th>
//                 ))}
//                 <th>Actions</th>
//               </tr>
//             </thead>

//             <tbody>
//               {filtered.length ? (
//                 filtered.map((row) => (
//                   <tr key={row.id}>
//                     {columns.map((column) => (
//                       <td key={column}>
//                         {column === "amount" || column === "actual"
//                           ? money(row[column])
//                           : row[column] ?? "—"}
//                       </td>
//                     ))}

//                     <td>
//                       <div className="fm-row-actions">
//                         <button onClick={() => open(row)}>Edit</button>
//                         <button
//                           className="danger"
//                           onClick={() => remove(row.id)}
//                         >
//                           Delete
//                         </button>
//                       </div>
//                     </td>
//                   </tr>
//                 ))
//               ) : (
//                 <tr>
//                   <td
//                     colSpan={columns.length + 1}
//                     className="fm-empty"
//                   >
//                     No records match your search.
//                   </td>
//                 </tr>
//               )}
//             </tbody>
//           </table>
//         </div>

//         <p className="fm-muted">
//           Create, edit, delete, search, filter and CSV export are browser-side
//           demonstration interactions. Connect the organisation-scoped API for
//           permanent shared records.
//         </p>
//       </Panel>

//       {editing !== null && (
//         <Panel
//           title={
//             editing === "new"
//               ? `Add ${title} record`
//               : `Edit ${title} record`
//           }
//         >
//           <div className="fm-form-grid">
//             {columns.map((column) => (
//               <label key={column}>
//                 {labels[column]}

//                 {column === "status" ? (
//                   <select
//                     value={form[column] || ""}
//                     onChange={(event) => change(column, event.target.value)}
//                   >
//                     {(isPayroll
//                       ? ["Imported summary", "Reviewed"]
//                       : isBudget
//                         ? ["Active", "Draft", "Closed"]
//                         : [
//                             "Pending",
//                             "Due soon",
//                             "Overdue",
//                             "Paid",
//                             "Received",
//                             "Active",
//                             "Inactive",
//                           ]
//                     ).map((item) => (
//                       <option key={item}>{item}</option>
//                     ))}
//                   </select>
//                 ) : column === "type" ? (
//                   <select
//                     value={form[column] || "Bank"}
//                     onChange={(event) => change(column, event.target.value)}
//                   >
//                     <option>Bank</option>
//                     <option>Cash</option>
//                   </select>
//                 ) : column === "currency" ? (
//                   <select
//                     value={form[column] || "INR"}
//                     onChange={(event) => change(column, event.target.value)}
//                   >
//                     <option>INR</option>
//                     <option>USD</option>
//                     <option>EUR</option>
//                   </select>
//                 ) : (
//                   <input
//                     type={
//                       column === "amount" ||
//                       column === "actual" ||
//                       column === "headcount"
//                         ? "number"
//                         : column === "date" || column === "due"
//                           ? "date"
//                           : column === "period"
//                             ? "month"
//                             : "text"
//                     }
//                     min={
//                       column === "amount" ||
//                       column === "actual" ||
//                       column === "headcount"
//                         ? "0"
//                         : undefined
//                     }
//                     value={form[column] ?? ""}
//                     onChange={(event) => change(column, event.target.value)}
//                   />
//                 )}
//               </label>
//             ))}
//           </div>

//           {notice && <p className="fm-inline-notice">{notice}</p>}

//           <div className="fm-row-actions">
//             <button
//               className="fm-button fm-button-secondary"
//               onClick={() => setEditing(null)}
//             >
//               Cancel
//             </button>

//             <button className="fm-button" onClick={save}>
//               Save record
//             </button>
//           </div>
//         </Panel>
//       )}

//       {notice && editing === null && (
//         <p className="fm-inline-notice">{notice}</p>
//       )}
//     </>
//   );
// }

// function Overview() {
//   return (
//     <>
//       <Head
//         title="Financial Overview"
//         desc="A consolidated view of cash, performance, obligations and budget position."
//       />

//       <DemoNote />

//       <div className="fm-kpi-grid">
//         {[
//           ["Available cash", money(DEMO.cash)],
//           ["Total revenue", money(DEMO.revenue)],
//           ["Operating expenses", money(DEMO.expenses)],
//           ["Net cash movement", money(DEMO.revenue - DEMO.expenses)],
//           ["Outstanding receivables", money(DEMO.receivables)],
//           ["Outstanding payables", money(DEMO.payables)],
//           ["Upcoming payroll", money(DEMO.payroll)],
//           ["Budget utilisation", `${(DEMO.actual / DEMO.budget * 100).toFixed(1)}%`],
//         ].map((item) => (
//           <Stat
//             key={item[0]}
//             label={item[0]}
//             value={item[1]}
//             note="Illustrative sample"
//           />
//         ))}
//       </div>

//       <div className="fm-two-col">
//         <Panel title="Revenue and expense trend">
//           <div className="fm-bars">
//             {[
//               ["Jun", 62, 42],
//               ["Jul", 72, 48],
//               ["Aug", 66, 54],
//               ["Sep", 83, 58],
//               ["Oct", 78, 63],
//               ["Nov", 90, 55],
//             ].map(([month, revenue, expenses]) => (
//               <div className="fm-bar-group" key={month}>
//                 <div className="fm-bar-pair">
//                   <i style={{ height: `${revenue}%` }} />
//                   <i
//                     className="expense"
//                     style={{ height: `${expenses}%` }}
//                   />
//                 </div>
//                 <small>{month}</small>
//               </div>
//             ))}
//           </div>

//           <div className="fm-legend">
//             <span>Revenue</span>
//             <span>Expenses</span>
//           </div>
//         </Panel>

//         <Panel title="Budget versus actual">
//           <div className="fm-progress-label">
//             <span>Operating budget</span>
//             <b>
//               {money(DEMO.actual)} / {money(DEMO.budget)}
//             </b>
//           </div>

//           <div className="fm-progress">
//             <i
//               style={{
//                 width: `${DEMO.actual / DEMO.budget * 100}%`,
//               }}
//             />
//           </div>

//           <p className="fm-muted">
//             Variance: {money(DEMO.actual - DEMO.budget)} · sample only.
//           </p>
//         </Panel>
//       </div>

//       <p className="fm-warning">
//         Dashboard charts and KPIs use illustrative values in this ZIP. Replace
//         them with verified API responses before business use.
//       </p>
//     </>
//   );
// }

// function Forecast() {
//   const [days, setDays] = useState(30);
//   const [opening, setOpening] = useState(500000);
//   const [inflow, setInflow] = useState(200000);
//   const [payroll, setPayroll] = useState(300000);
//   const [other, setOther] = useState(50000);
//   const [suppliers, setSuppliers] = useState(100000);

//   const closing =
//     Number(opening) +
//     Number(inflow) -
//     Number(payroll) -
//     Number(other) -
//     Number(suppliers);

//   return (
//     <>
//       <Head
//         title="Cash Flow Forecast"
//         desc="Review a forecast period and adjust assumptions to see the arithmetic impact."
//       />

//       <DemoNote />

//       <Panel title="Forecast assumptions">
//         <div className="fm-form-grid">
//           {[
//             ["Forecast period", days, setDays, "select"],
//             ["Opening cash (₹)", opening, setOpening],
//             ["Expected collections (₹)", inflow, setInflow],
//             ["Payroll (₹)", payroll, setPayroll],
//             ["Other expenses (₹)", other, setOther],
//             ["Supplier bills (₹)", suppliers, setSuppliers],
//           ].map(([label, value, setter, type]) => (
//             <label key={label}>
//               {label}

//               {type === "select" ? (
//                 <select
//                   value={value}
//                   onChange={(event) => setter(Number(event.target.value))}
//                 >
//                   {[7, 30, 60, 90].map((number) => (
//                     <option key={number} value={number}>
//                       {number} days
//                     </option>
//                   ))}
//                 </select>
//               ) : (
//                 <input
//                   type="number"
//                   min="0"
//                   value={value}
//                   onChange={(event) => setter(event.target.value)}
//                 />
//               )}
//             </label>
//           ))}
//         </div>

//         <div className="fm-calc">
//           {[
//             ["Opening cash", money(opening)],
//             ["+ Expected collections", money(inflow)],
//             ["− Payroll", money(payroll)],
//             ["− Other expenses", money(other)],
//             ["− Supplier bills", money(suppliers)],
//             [`Projected closing · ${days} days`, money(closing)],
//           ].map((item) => (
//             <div key={item[0]}>
//               <span>{item[0]}</span>
//               <b>{item[1]}</b>
//             </div>
//           ))}
//         </div>

//         <p className="fm-muted">
//           Illustrative arithmetic only. A real forecast needs dated cash
//           movements, verified balances, assumptions, source records, lowest
//           projected balance and negative-cash dates.
//         </p>
//       </Panel>

//       <Panel title="Forecast review checklist">
//         <ul className="fm-checks">
//           <li>Verify opening bank and cash balances</li>
//           <li>Confirm collection amounts and expected dates</li>
//           <li>Include payroll, supplier bills and recurring expenses</li>
//           <li>Review restricted cash and missing data</li>
//           <li>Save forecast version and assumptions through backend service</li>
//         </ul>
//       </Panel>
//     </>
//   );
// }

// function Simulator() {
//   const [rev, setRev] = useState(-20);
//   const [pay, setPay] = useState(10);
//   const [delay, setDelay] = useState(0);
//   const [extra, setExtra] = useState(0);

//   const base = 500000 + 200000 - 300000 - 50000 - 100000;
//   const receipts = 200000 * (1 + rev / 100);

//   const close =
//     500000 +
//     (delay ? 0 : receipts) -
//     300000 * (1 + pay / 100) -
//     50000 -
//     100000 -
//     Number(extra);

//   return (
//     <>
//       <Head
//         title="What-if Simulator"
//         desc="Explore revenue, payroll, collection-delay and extra-expense assumptions."
//       />

//       <DemoNote />

//       <div className="fm-two-col">
//         <Panel title="Scenario controls">
//           <label className="fm-range">
//             Revenue / collections change <b>{rev}%</b>
//             <input
//               type="range"
//               min="-30"
//               max="30"
//               step="10"
//               value={rev}
//               onChange={(event) => setRev(Number(event.target.value))}
//             />
//           </label>

//           <label className="fm-range">
//             Payroll change <b>+{pay}%</b>
//             <input
//               type="range"
//               min="0"
//               max="20"
//               step="5"
//               value={pay}
//               onChange={(event) => setPay(Number(event.target.value))}
//             />
//           </label>

//           <label>
//             Collection delay
//             <select
//               value={delay}
//               onChange={(event) => setDelay(Number(event.target.value))}
//             >
//               <option value="0">No delay</option>
//               <option value="7">7 days</option>
//               <option value="15">15 days</option>
//               <option value="30">30 days</option>
//             </select>
//           </label>

//           <label>
//             Additional one-time expense (₹)
//             <input
//               type="number"
//               min="0"
//               value={extra}
//               onChange={(event) => setExtra(event.target.value)}
//             />
//           </label>
//         </Panel>

//         <Panel title="Scenario result">
//           {[
//             ["Baseline closing cash", money(base)],
//             ["Scenario closing cash", money(close)],
//             ["Difference", money(close - base)],
//             ["Lowest balance", "Requires dated forecast inputs"],
//             [
//               "Shortfall indicator",
//               close < 0
//                 ? "Potential cash shortfall"
//                 : "No negative closing balance in this illustration",
//             ],
//           ].map((item) => (
//             <div className="fm-result" key={item[0]}>
//               <span>{item[0]}</span>
//               <b>{item[1]}</b>
//             </div>
//           ))}
//         </Panel>
//       </div>

//       <p className="fm-warning">
//         Scenario values are separate frontend calculations and do not modify
//         actual records. Backend scenario persistence and daily lowest-balance
//         calculation are not included in this frontend-only package.
//       </p>
//     </>
//   );
// }

// function Assistant() {
//   const [q, setQ] = useState("");
//   const [history, setHistory] = useState([]);

//   const send = () => {
//     if (!q.trim()) return;

//     setHistory((current) => [
//       ...current,
//       {
//         q,
//         answer:
//           "The AI assistant API is not connected in this frontend package. No financial answer has been generated. Connect the authorised backend endpoint to retrieve verified calculations, reporting period, assumptions and source references.",
//       },
//     ]);

//     setQ("");
//   };

//   return (
//     <>
//       <Head
//         title="AI CFO Assistant"
//         desc="Ask financial questions with answers intended to be grounded in authorised company data."
//       />

//       <Panel title="Financial decision support">
//         <div className="fm-chat-intro">
//           <div className="fm-chat-icon">AI</div>
//           <div>
//             <b>Auron CFO Copilot</b>
//             <p>Suggested questions and conversation interface</p>
//           </div>
//         </div>

//         <div className="fm-prompts">
//           {[
//             "What is our current cash position?",
//             "Which customer invoices are overdue?",
//             "Can we afford next month's payroll?",
//             "What is our 30-day projected cash?",
//             "Why did expenses increase?",
//           ].map((item) => (
//             <button key={item} onClick={() => setQ(item)}>
//               {item}
//             </button>
//           ))}
//         </div>

//         <div className="fm-chat-history">
//           {history.map((item, index) => (
//             <div className="fm-message" key={index}>
//               <b>You</b>
//               <p>{item.q}</p>
//               <b>Connection status</b>
//               <p>{item.answer}</p>
//             </div>
//           ))}
//         </div>

//         <div className="fm-chat-input">
//           <input
//             value={q}
//             onChange={(event) => setQ(event.target.value)}
//             onKeyDown={(event) => event.key === "Enter" && send()}
//             placeholder="Ask a financial question..."
//           />

//           <button className="fm-button" onClick={send}>
//             Send
//           </button>
//         </div>
//       </Panel>
//     </>
//   );
// }

// function Reports() {
//   const reports = [
//     "Financial overview",
//     "Cash position",
//     "7 / 30 / 60 / 90-day forecasts",
//     "Revenue summary",
//     "Expense summary",
//     "Receivables ageing",
//     "Payables ageing",
//     "Payroll cost summary",
//     "Budget versus actual",
//     "Department spending",
//     "Cash runway",
//     "Scenario comparison",
//     "Financial health summary",
//     "Monthly management report",
//   ];

//   const [report, setReport] = useState(reports[0]);
//   const [period, setPeriod] = useState("2026-11");

//   return (
//     <>
//       <Head
//         title="Reports"
//         desc="Select a management report and export a clearly labelled sample manifest."
//       />

//       <DemoNote />

//       <Panel title="Report generation">
//         <div className="fm-form-grid">
//           <label>
//             Report type
//             <select
//               value={report}
//               onChange={(event) => setReport(event.target.value)}
//             >
//               {reports.map((item) => (
//                 <option key={item}>{item}</option>
//               ))}
//             </select>
//           </label>

//           <label>
//             Reporting period
//             <input
//               type="month"
//               value={period}
//               onChange={(event) => setPeriod(event.target.value)}
//             />
//           </label>

//           <label>
//             Format
//             <select defaultValue="CSV">
//               <option>CSV</option>
//               <option disabled>PDF · requires report service</option>
//               <option disabled>Excel · requires report service</option>
//             </select>
//           </label>
//         </div>

//         <button
//           className="fm-button"
//           onClick={() =>
//             exportCSV(
//               "auron-report-manifest.csv",
//               [
//                 "Report",
//                 "Period",
//                 "Currency",
//                 "Data classification",
//                 "Generated on",
//               ],
//               [[
//                 report,
//                 period,
//                 "INR",
//                 "Frontend demo manifest · not financial report",
//                 new Date().toISOString(),
//               ]]
//             )
//           }
//         >
//           Download CSV manifest
//         </button>

//         <p className="fm-muted">
//           This exports report metadata only, not calculated financial report
//           content. Secure PDF/Excel/CSV report generation requires backend data
//           and export services.
//         </p>
//       </Panel>

//       <Panel title="Available report catalogue">
//         <div className="fm-report-grid">
//           {reports.map((item) => (
//             <button
//               className={report === item ? "fm-report active" : "fm-report"}
//               key={item}
//               onClick={() => setReport(item)}
//             >
//               {item}
//               <span>›</span>
//             </button>
//           ))}
//         </div>
//       </Panel>
//     </>
//   );
// }

// function Alerts() {
//   const [items, setItems] = useState([
//     {
//       id: 1,
//       title: "Supplier payment approaching",
//       detail: "Northstar Supplies · ₹60,000 · sample alert",
//       level: "warning",
//       read: false,
//     },
//     {
//       id: 2,
//       title: "Overdue customer invoice",
//       detail: "Bluewave Retail · ₹50,000 · sample alert",
//       level: "danger",
//       read: false,
//     },
//     {
//       id: 3,
//       title: "Forecast requires review",
//       detail: "Confirm expected collections before relying on projected cash.",
//       level: "info",
//       read: true,
//     },
//   ]);

//   return (
//     <>
//       <Head
//         title="Alerts & Notifications"
//         desc="Review alerts and mark sample notifications as read."
//       />

//       <DemoNote />

//       <div className="fm-alert-list">
//         {items.map((item) => (
//           <article
//             className={`fm-alert ${item.level}`}
//             key={item.id}
//           >
//             <div>
//               <b>{item.title}</b>
//               <p>{item.detail}</p>
//               <small>{item.read ? "Read" : "Unread · demo alert"}</small>
//             </div>

//             <button
//               className="fm-button fm-button-secondary"
//               onClick={() =>
//                 setItems((current) =>
//                   current.map((row) =>
//                     row.id === item.id
//                       ? { ...row, read: !row.read }
//                       : row
//                   )
//                 )
//               }
//             >
//               {item.read ? "Mark unread" : "Mark read"}
//             </button>
//           </article>
//         ))}
//       </div>

//       <p className="fm-muted">
//         Live alert creation, threshold configuration, assignment and
//         deduplication require notification APIs.
//       </p>
//     </>
//   );
// }

// function Subscription() {
//   const [plan, setPlan] = useState("Growth");

//   return (
//     <>
//       <Head
//         title="Subscription & Billing"
//         desc="Review plan options and the usage dimensions that the product must enforce."
//       />

//       <DemoNote />

//       <Panel title="Plan comparison">
//         <div className="fm-plan-grid">
//           {[
//             ["Starter", "₹1,499 / month"],
//             ["Growth", "₹3,999 / month"],
//             ["Business", "₹9,999 / month"],
//             ["Enterprise", "Custom pricing"],
//           ].map(([name, price]) => (
//             <button
//               key={name}
//               className={plan === name ? "fm-plan active" : "fm-plan"}
//               onClick={() => setPlan(name)}
//             >
//               <b>{name}</b>
//               <strong>{price}</strong>
//               <span>
//                 {plan === name ? "Selected for preview" : "Select plan"}
//               </span>
//             </button>
//           ))}
//         </div>

//         <p className="fm-muted">
//           Selected plan preview: {plan}. No payment, renewal or plan change is
//           performed from this screen.
//         </p>
//       </Panel>

//       <Panel title="Usage and entitlement dimensions">
//         <div className="fm-kpi-grid">
//           {[
//             ["Active users", "API required"],
//             ["Monthly imports", "API required"],
//             ["AI usage", "API required"],
//             ["Storage", "API required"],
//           ].map((item) => (
//             <Stat
//               key={item[0]}
//               label={item[0]}
//               value="—"
//               note={item[1]}
//             />
//           ))}
//         </div>

//         <ul className="fm-checks">
//           <li>Maximum users and organisation seats</li>
//           <li>Monthly import volume and storage</li>
//           <li>Forecast and advanced scenario access</li>
//           <li>Report export limits and AI usage</li>
//           <li>Renewal, expiry and retention policy</li>
//         </ul>

//         <p className="fm-warning">
//           Subscription entitlements must be enforced server-side. Frontend
//           selection is not billing or security enforcement.
//         </p>
//       </Panel>
//     </>
//   );
// }

// /* ORGANISATION ONBOARDING */

// function Onboarding({ user }) {
//   const [progress, setProgress] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [error, setError] = useState("");

//   // Logo upload states
//   const [showLogoUpload, setShowLogoUpload] = useState(false);
//   const [logoFile, setLogoFile] = useState(null);
//   const [logoPreview, setLogoPreview] = useState("");
//   const [uploadingLogo, setUploadingLogo] = useState(false);

//   // Get current organization
//   const organization = user?.organizations?.[0];

//   const organizationId =
//     organization?.organization_id ??
//     organization?.organization?.id ??
//     organization?.id ??
//     user?.organization_id ??
//     user?.organization?.id;

//   // --------------------------------------------------
//   // FETCH ONBOARDING PROGRESS
//   // --------------------------------------------------

//   const fetchOnboardingProgress = async () => {
//     if (!organizationId) {
//       setError("Organisation ID not found.");
//       setLoading(false);
//       return;
//     }

//     try {
//       setLoading(true);
//       setError("");

//       const data = await apiRequest(
//         `/accounts/onboarding-progress/?organization_id=${encodeURIComponent(
//           organizationId
//         )}`
//       );

//       setProgress(data);

//     } catch (err) {
//       setError(
//         err.message || "Unable to load onboarding progress."
//       );

//     } finally {
//       setLoading(false);
//     }
//   };

//   // --------------------------------------------------
//   // LOAD PROGRESS WHEN COMPONENT OPENS
//   // --------------------------------------------------

//   useEffect(() => {
//     let isMounted = true;

//     const loadProgress = async () => {
//       if (!organizationId) {
//         if (isMounted) {
//           setError("Organisation ID not found.");
//           setLoading(false);
//         }
//         return;
//       }

//       try {
//         const data = await apiRequest(
//           `/accounts/onboarding-progress/?organization_id=${encodeURIComponent(
//             organizationId
//           )}`
//         );

//         if (isMounted) {
//           setProgress(data);
//           setError("");
//         }

//       } catch (err) {
//         if (isMounted) {
//           setError(
//             err.message || "Unable to load onboarding progress."
//           );
//         }

//       } finally {
//         if (isMounted) {
//           setLoading(false);
//         }
//       }
//     };

//     loadProgress();

//     return () => {
//       isMounted = false;
//     };
//   }, [organizationId]);

//   // --------------------------------------------------
//   // SELECT ORGANIZATION LOGO
//   // --------------------------------------------------

//   const handleLogoChange = (event) => {
//     const file = event.target.files?.[0];

//     if (!file) return;

//     const allowedTypes = [
//       "image/png",
//       "image/jpeg",
//     ];

//     // Validate image type
//     if (!allowedTypes.includes(file.type)) {
//       setError("Please select a PNG or JPG image.");
//       event.target.value = "";
//       return;
//     }

//     // Validate image size (5 MB)
//     if (file.size > 5 * 1024 * 1024) {
//       setError("Logo size must be less than 5 MB.");
//       event.target.value = "";
//       return;
//     }

//     // Revoke previous preview URL
//     if (logoPreview) {
//       URL.revokeObjectURL(logoPreview);
//     }

//     setLogoFile(file);
//     setLogoPreview(URL.createObjectURL(file));
//     setError("");
//   };

//   // --------------------------------------------------
//   // UPLOAD ORGANIZATION LOGO
//   // --------------------------------------------------

//   const handleLogoUpload = async () => {
//     if (!logoFile) {
//       setError("Please select a logo first.");
//       return;
//     }

//     if (!organizationId) {
//       setError("Organisation ID not found.");
//       return;
//     }

//     try {
//       setUploadingLogo(true);
//       setError("");

//       // Create FormData
//       const formData = new FormData();

//       formData.append("logo", logoFile);

//       // Send image to Django backend
//       await apiRequest(
//         `/organizations/logo/?organization_id=${encodeURIComponent(
//           organizationId
//         )}`,
//         {
//           method: "POST",
//           body: formData,
//         }
//       );

//       // Clear preview URL
//       if (logoPreview) {
//         URL.revokeObjectURL(logoPreview);
//       }

//       setLogoFile(null);
//       setLogoPreview("");
//       setShowLogoUpload(false);

//       // Refresh onboarding progress
//       await fetchOnboardingProgress();

//       alert("Organisation logo uploaded successfully!");

//     } catch (err) {
//       setError(
//         err.message || "Unable to upload organisation logo."
//       );

//     } finally {
//       setUploadingLogo(false);
//     }
//   };

//   // --------------------------------------------------
//   // CLEANUP PREVIEW URL
//   // --------------------------------------------------

//   useEffect(() => {
//     return () => {
//       if (logoPreview) {
//         URL.revokeObjectURL(logoPreview);
//       }
//     };
//   }, [logoPreview]);

//   // --------------------------------------------------
//   // LOADING SCREEN
//   // --------------------------------------------------

//   if (loading) {
//     return (
//       <>
//         <Head
//           title="Organisation Onboarding"
//           desc="Track your organisation setup progress."
//         />

//         <p className="fm-muted">
//           Loading onboarding progress...
//         </p>
//       </>
//     );
//   }

//   // --------------------------------------------------
//   // ERROR SCREEN
//   // --------------------------------------------------

//   if (error && !progress) {
//     return (
//       <>
//         <Head
//           title="Organisation Onboarding"
//           desc="Track your organisation setup progress."
//         />

//         <div className="fm-panel">
//           <p className="fm-inline-notice">
//             {error}
//           </p>
//         </div>
//       </>
//     );
//   }

//   if (!progress) return null;

//   // --------------------------------------------------
//   // MAIN ONBOARDING UI
//   // --------------------------------------------------

//   return (
//     <>
//       <Head
//         title="Organisation Onboarding"
//         desc="Track the key setup information needed before opening the financial workspace."
//       />

//       {/* KPI CARDS */}

//       <div className="fm-kpi-grid">

//         <Stat
//           label="Organisation"
//           value={progress.organization_name}
//           note="Current organisation"
//         />

//         <Stat
//           label="Setup progress"
//           value={`${progress.progress_percentage}%`}
//           note="Live backend progress"
//         />

//         <Stat
//           label="Completed items"
//           value={`${progress.completed_items}/${progress.total_items}`}
//           note="Checklist completion"
//         />

//         <Stat
//           label="Pending items"
//           value={
//             progress.total_items - progress.completed_items
//           }
//           note="Remaining setup tasks"
//         />

//       </div>

//       {/* ORGANISATION CHECKLIST */}

//       <Panel title="Organisation setup checklist">

//         <div className="fm-progress-label">
//           <span>Overall setup progress</span>

//           <b>
//             {progress.progress_percentage}%
//           </b>
//         </div>

//         <div className="fm-progress">
//           <i
//             style={{
//               width: `${progress.progress_percentage}%`,
//             }}
//           />
//         </div>

//         <div className="fm-onboard-grid">

//           {progress.checklist.map((item, index) => (
//             <div
//               className="fm-onboard-item"
//               key={item.key}
//             >

//               <span>
//                 <b>
//                   {String(index + 1).padStart(2, "0")}
//                 </b>

//                 {item.title}
//               </span>

//               {item.key === "organization_logo" &&
//               !item.completed ? (

//                 <button
//                   type="button"
//                   className="fm-button fm-button-secondary"
//                   onClick={() => {
//                     setError("");
//                     setShowLogoUpload(true);
//                   }}
//                 >
//                   Upload logo
//                 </button>

//               ) : (

//                 <strong
//                   className={
//                     item.completed
//                       ? "fm-status-completed"
//                       : "fm-status-pending"
//                   }
//                 >
//                   {item.completed
//                     ? "✓ Completed"
//                     : "Pending"}
//                 </strong>

//               )}

//             </div>
//           ))}

//         </div>

//       </Panel>

//       {/* LOGO UPLOAD PANEL */}

//       {showLogoUpload && (

//         <Panel title="Upload organisation logo">

//           <div className="fm-logo-upload">

//             <p className="fm-muted">
//               Select your organisation logo.
//               PNG or JPG, maximum 5 MB.
//             </p>

//             {/* IMAGE INPUT */}

//             <input
//               type="file"
//               accept="image/png,image/jpeg"
//               onChange={handleLogoChange}
//               disabled={uploadingLogo}
//             />

//             {/* IMAGE PREVIEW */}

//             {logoPreview && (

//               <div className="fm-logo-preview">

//                 <img
//                   src={logoPreview}
//                   alt="Organisation logo preview"
//                 />

//               </div>

//             )}

//             {/* ERROR MESSAGE */}

//             {error && (

//               <p className="fm-inline-notice">
//                 {error}
//               </p>

//             )}

//             {/* ACTION BUTTONS */}

//             <div className="fm-row-actions">

//               <button
//                 type="button"
//                 className="fm-button fm-button-secondary"
//                 disabled={uploadingLogo}
//                 onClick={() => {

//                   if (logoPreview) {
//                     URL.revokeObjectURL(logoPreview);
//                   }

//                   setShowLogoUpload(false);
//                   setLogoFile(null);
//                   setLogoPreview("");
//                   setError("");

//                 }}
//               >
//                 Cancel
//               </button>

//               <button
//                 type="button"
//                 className="fm-button"
//                 disabled={!logoFile || uploadingLogo}
//                 onClick={handleLogoUpload}
//               >
//                 {uploadingLogo
//                   ? "Uploading..."
//                   : "Save logo"}
//               </button>

//             </div>

//           </div>

//         </Panel>

//       )}

//     </>
//   );
// }



// /* AUDIT LOGS */

// function AuditLogs() {
//   const rows = [
//     ["2026-11-19 16:20", "Transaction", "Updated transaction description", "Business Owner", "Demo event"],
//     ["2026-11-19 15:55", "Transaction", "Marked transaction reviewed", "Business Owner", "Demo event"],
//     ["2026-11-19 14:10", "Import", "Uploaded CSV import", "Finance Manager", "Demo event"],
//     ["2026-11-18 11:30", "Financial settings", "Updated account settings", "Business Owner", "Demo event"],
//   ];

//   return (
//     <>
//       <Head
//         title="Audit Logs"
//         desc="Review the audit-history fields required for traceability."
//       />

//       <DemoNote />

//       <Panel title="Activity history">
//         <div className="fm-table-wrap">
//           <table className="fm-table">
//             <thead>
//               <tr>
//                 {["Timestamp", "Area", "Action", "Actor", "Source"].map(
//                   (item) => (
//                     <th key={item}>{item}</th>
//                   )
//                 )}
//               </tr>
//             </thead>

//             <tbody>
//               {rows.map((row, index) => (
//                 <tr key={index}>
//                   {row.map((item, columnIndex) => (
//                     <td key={columnIndex}>{item}</td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>

//         <p className="fm-muted">
//           These are illustrative rows only. A real audit log must load
//           immutable, organisation-scoped events from the backend and enforce
//           viewer permissions.
//         </p>
//       </Panel>
//     </>
//   );
// }

// /* FINANCIAL HEALTH */

// function Health() {
//   return (
//     <>
//       <Head
//         title="Financial Health"
//         desc="Understand key business indicators and their calculation requirements."
//       />

//       <DemoNote />

//       <div className="fm-kpi-grid">
//         {[
//           ["Cash position", money(DEMO.cash)],
//           ["Payroll / revenue", `${DEMO.payroll / DEMO.revenue * 100}%`],
//           ["Budget utilisation", `${(DEMO.actual / DEMO.budget * 100).toFixed(1)}%`],
//           ["Cash runway", "Not calculated"],
//         ].map((item) => (
//           <Stat
//             key={item[0]}
//             label={item[0]}
//             value={item[1]}
//             note="Illustrative / source data required"
//           />
//         ))}
//       </div>

//       <Panel title="Indicator methodology">
//         <div className="fm-table-wrap">
//           <table className="fm-table">
//             <thead>
//               <tr>
//                 <th>Indicator</th>
//                 <th>Calculation</th>
//                 <th>Required caution</th>
//               </tr>
//             </thead>

//             <tbody>
//               {[
//                 ["Closing cash", "Opening + inflows − outflows", "Avoid double counting"],
//                 ["Variance", "Actual − budget", "Classify favourable by category"],
//                 ["Payroll ratio", "Payroll / revenue × 100", "Industry context matters"],
//                 ["Cash runway", "Available cash / average monthly net cash burn", "Only when burn is positive"],
//                 ["Revenue growth", "(Current − previous) / previous × 100", "Comparable periods required"],
//               ].map((row) => (
//                 <tr key={row[0]}>
//                   {row.map((item) => (
//                     <td key={item}>{item}</td>
//                   ))}
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </Panel>
//     </>
//   );
// }

// /* IMPORT PREVIEW */

// function ImportGuide() {
//   const [file, setFile] = useState(null);
//   const [rows, setRows] = useState([]);
//   const [error, setError] = useState("");

//   const parse = (selectedFile) => {
//     setFile(selectedFile);
//     setError("");
//     setRows([]);

//     if (!selectedFile) return;

//     if (!selectedFile.name.toLowerCase().endsWith(".csv")) {
//       setError(
//         "This frontend preview currently parses CSV files only. XLS/XLSX upload and server-side validation must use the import API."
//       );
//       return;
//     }

//     const reader = new FileReader();

//     reader.onload = () => {
//       const lines = String(reader.result)
//         .split(/\r?\n/)
//         .filter(Boolean);

//       const parsed = lines
//         .slice(0, 21)
//         .map((line) =>
//           line.split(",").map((value) => value.replace(/^"|"$/g, ""))
//         );

//       setRows(parsed);
//     };

//     reader.onerror = () => {
//       setError("Could not read this file.");
//     };

//     reader.readAsText(selectedFile);
//   };

//   return (
//     <>
//       <Head
//         title="Import Preview Guide"
//         desc="Preview CSV headers and sample rows before using the existing import workflow."
//       />

//       <DemoNote />

//       <Panel title="CSV file preview">
//         <label className="fm-upload">
//           Choose CSV file
//           <input
//             type="file"
//             accept=".csv,.xlsx,.xls"
//             onChange={(event) => parse(event.target.files?.[0])}
//           />
//         </label>

//         {file && (
//           <p className="fm-muted">Selected: {file.name}</p>
//         )}

//         {error && <p className="fm-inline-notice">{error}</p>}

//         {rows.length > 0 && (
//           <>
//             <div className="fm-table-wrap">
//               <table className="fm-table">
//                 <tbody>
//                   {rows.map((row, index) => (
//                     <tr key={index}>
//                       {row.map((value, columnIndex) =>
//                         index === 0 ? (
//                           <th key={columnIndex}>{value}</th>
//                         ) : (
//                           <td key={columnIndex}>{value}</td>
//                         )
//                       )}
//                     </tr>
//                   ))}
//                 </tbody>
//               </table>
//             </div>

//             <p className="fm-muted">
//               Showing at most 20 data rows. This browser preview does not map
//               columns, validate organisation/account ownership, detect
//               duplicates or save transactions.
//             </p>
//           </>
//         )}
//       </Panel>
//     </>
//   );
// }

// /* ROUTE CONTENT */

// function Content({ path, user }) {
//   const route = routes.find((item) => item[0] === path) || routes[0];

//   if (path === "/financial-overview") return <Overview />;
//   if (path === "/cash-forecast") return <Forecast />;
//   if (path === "/simulator") return <Simulator />;
//   if (path === "/ai-assistant") return <Assistant />;
//   if (path === "/reports") return <Reports />;
//   if (path === "/alerts") return <Alerts />;
//   if (path === "/subscription") return <Subscription />;

//   // Important: pass the logged-in user to Onboarding.
//   if (path === "/onboarding") return <Onboarding user={user} />;

//   if (path === "/audit-logs") return <AuditLogs />;
//   if (path === "/financial-health") return <Health />;
//   if (path === "/import-preview") return <ImportGuide />;

//   return (
//     <DataWorkspace
//       path={path}
//       title={route[1]}
//       desc={route[2]}
//     />
//   );
// }

// /* MAIN FINANCE MODULE */

// export default function FinanceModule() {
//   const location = useLocation();
//   const navigate = useNavigate();

//   const user = location.state?.user;

//   const role =
//     user?.organizations?.[0]?.role?.toLowerCase() || "";

//   // Restrict payroll access based on the logged-in user's role.
//   if (
//     location.pathname === "/payroll" &&
//     ![
//       "business owner",
//       "cfo / finance head",
//       "finance manager",
//     ].includes(role)
//   ) {
//     return (
//       <div className="fm-auth-required">
//         <h2>Payroll access restricted</h2>
//         <p>
//           Your current role is not authorised to view payroll summaries.
//         </p>

//         <button
//           className="fm-button"
//           onClick={() => navigate("/dashboard")}
//         >
//           Return to dashboard
//         </button>
//       </div>
//     );
//   }

//   if (!user) {
//     return (
//       <div className="fm-auth-required">
//         <h2>Login required</h2>

//         <button
//           className="fm-button"
//           onClick={() => navigate("/", { replace: true })}
//         >
//           Go to login
//         </button>
//       </div>
//     );
//   }

//   return (
//     <MainLayout
//       user={user}
//       onLogout={() => navigate("/", { replace: true })}
//     >
//       <div className="finance-module-page">
//         <Content
//           path={location.pathname}
//           user={user}
//         />
//       </div>
//     </MainLayout>
//   );
// }






import { useEffect, useState } from "react";
=======
import { useEffect, useMemo, useState } from "react";
>>>>>>> 37777d8c0d0663aa663aa5f94d2dccc823154411
import { apiRequest } from "../auth/AuthService";
import { useLocation, useNavigate } from "react-router-dom";
import MainLayout from "../../components/layout/MainLayout";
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

<<<<<<< HEAD
=======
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

>>>>>>> 37777d8c0d0663aa663aa5f94d2dccc823154411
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

<<<<<<< HEAD
function Overview({ user }) {
  const { transactions, accounts, openingBalances, analytics, loading, error, refresh } = useFinanceSnapshot(user);
  const currency = user?.organizations?.[0]?.base_currency || accounts[0]?.currency || "INR";
  const currencyTransactions = transactions.filter((item) => (item.currency || currency) === currency);
  const revenue = currencyTransactions.filter((item) => item.transaction_type === "revenue").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const expenses = currencyTransactions.filter((item) => item.transaction_type === "expense").reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const activeAccounts = accounts.filter((account) => account.is_active && account.currency === currency);
  const balances = activeAccounts.map((account) => accountBalance(account, openingBalances, transactions));
  const hasCompleteBalances = activeAccounts.length > 0 && balances.every((value) => value !== null);
  const availableCash = hasCompleteBalances ? balances.reduce((sum, value) => sum + value, 0) : null;
  const movement = Array.isArray(analytics?.cash_movement) ? analytics.cash_movement.slice(-6) : [];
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
        <Stat label="Receivables" value="Not connected" note="No receivables API/model in current backend" />
        <Stat label="Payables" value="Not connected" note="No payables API/model in current backend" />
        <Stat label="Payroll" value={payrollRatio == null ? "Not available" : `${Number(payrollRatio).toFixed(2)}%`} note="Data Engineer payroll-to-revenue ratio" />
        <Stat label="Budget utilisation" value="Not connected" note="No budget API/model in current backend" />
=======
function DataWorkspace({ path, title, desc }) {
  const [rows, setRows] = useLocalRows(path);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});
  const [notice, setNotice] = useState("");

  const isBudget = path === "/budgets";
  const isPayroll = path === "/payroll";
  const isAccount = path === "/bank-accounts";
  const isMoneyFlow = path === "/revenue" || path === "/expenses";

  const columns = isBudget
    ? ["name", "period", "department", "amount", "actual"]
    : isPayroll
      ? ["name", "period", "headcount", "department", "amount", "status"]
      : isAccount
        ? ["name", "type", "currency", "amount", "status"]
        : isMoneyFlow
          ? ["name", "period", "amount", "category"]
          : ["name", "ref", "date", "due", "amount", "status"];

  const labels = {
    name: isAccount
      ? "Account name"
      : isBudget
        ? "Budget name"
        : isPayroll
          ? "Summary name"
          : isMoneyFlow
            ? "Description"
            : path === "/receivables"
              ? "Customer"
              : "Supplier",
    period: "Period",
    department: "Department",
    amount: "Amount (₹)",
    actual: "Actual spend (₹)",
    headcount: "Headcount",
    type: "Account type",
    currency: "Currency",
    category: "Category",
    ref: "Reference",
    date: "Document date",
    due: "Due date",
    status: "Status",
  };

  const filtered = useMemo(
    () =>
      rows.filter(
        (row) =>
          columns.some((column) =>
            String(row[column] ?? "").toLowerCase().includes(query.toLowerCase())
          ) &&
          (status === "All" || row.status === status)
      ),
    [rows, columns, query, status]
  );

  const total = rows.reduce((sum, row) => sum + Number(row.amount || 0), 0);
  const actual = rows.reduce((sum, row) => sum + Number(row.actual || 0), 0);

  const open = (row = null) => {
    setEditing(row?.id ?? "new");

    setForm(
      row
        ? { ...row }
        : {
            name: "",
            period: "2026-11",
            department: "",
            amount: "",
            actual: "",
            headcount: "",
            type: "Bank",
            currency: "INR",
            category: "",
            ref: "",
            date: "2026-11-20",
            due: "2026-11-30",
            status: isBudget
              ? "Active"
              : isPayroll
                ? "Imported summary"
                : "Pending",
          }
    );

    setNotice("");
  };

  const change = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const save = () => {
    if (
      !form.name?.trim() ||
      Number(form.amount) < 0 ||
      form.amount === ""
    ) {
      setNotice("Enter a name/description and a valid amount.");
      return;
    }

    const next =
      editing === "new"
        ? [
            ...rows,
            {
              ...form,
              id: Math.max(0, ...rows.map((row) => Number(row.id) || 0)) + 1,
            },
          ]
        : rows.map((row) =>
            row.id === editing ? { ...form, id: editing } : row
          );

    setRows(next);
    setEditing(null);
    setNotice("Saved to workspace.");
  };

  const remove = (id) => {
    if (window.confirm("Delete this record?")) {
      setRows(rows.filter((row) => row.id !== id));
      setNotice("Record deleted.");
    }
  };

  const tableHeaders = columns.map((column) => labels[column]);

  return (
    <>
      <Head
        title={title}
        desc={desc}
        action={
          <button
            className="fm-button fm-button-secondary"
            onClick={() =>
              exportCSV(
                `${title.toLowerCase().replaceAll(" ", "-")}-export.csv`,
                tableHeaders,
                filtered.map((row) =>
                  columns.map((column) =>
                    column === "amount" || column === "actual"
                      ? Number(row[column] || 0)
                      : row[column]
                  )
                )
              )
            }
          >
            Export CSV
          </button>
        }
      />

      <DemoNote />

      <div className="fm-kpi-grid">
        <Stat
          label="Records"
          value={rows.length}
          note="Live workspace"
        />

        <Stat
          label={
            isMoneyFlow
              ? "Total amount"
              : isBudget
                ? "Budget total"
                : isPayroll
                  ? "Payroll total"
                  : "Total value"
          }
          value={money(total)}
          note="Illustrative records"
        />

        {isBudget && (
          <Stat
            label="Actual spend"
            value={money(actual)}
            note="Illustrative records"
          />
        )}

        <Stat
          label="Filtered results"
          value={filtered.length}
          note="Current search/filter"
        />
      </div>

      <Panel
        title={`${title} register`}
        action={
          <button className="fm-button" onClick={() => open()}>
            {isBudget
              ? "+ Create budget"
              : isPayroll
                ? "+ Add summary"
                : "+ Add record"}
          </button>
        }
      >
        <div className="fm-toolbar">
          <input
            className="fm-search"
            placeholder="Search records..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />

          {columns.includes("status") && (
            <select
              value={status}
              onChange={(event) => setStatus(event.target.value)}
            >
              <option>All</option>
              {[...new Set(rows.map((row) => row.status).filter(Boolean))].map(
                (item) => (
                  <option key={item}>{item}</option>
                )
              )}
            </select>
          )}
        </div>

        <div className="fm-table-wrap">
          <table className="fm-table">
            <thead>
              <tr>
                {tableHeaders.map((header) => (
                  <th key={header}>{header}</th>
                ))}
                <th>Actions</th>
              </tr>
            </thead>

            <tbody>
              {filtered.length ? (
                filtered.map((row) => (
                  <tr key={row.id}>
                    {columns.map((column) => (
                      <td key={column}>
                        {column === "amount" || column === "actual"
                          ? money(row[column])
                          : row[column] ?? "—"}
                      </td>
                    ))}

                    <td>
                      <div className="fm-row-actions">
                        <button onClick={() => open(row)}>Edit</button>
                        <button
                          className="danger"
                          onClick={() => remove(row.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={columns.length + 1}
                    className="fm-empty"
                  >
                    No records match your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="fm-muted">
          Create, edit, delete, search, filter and CSV export are browser-side
          demonstration interactions. Connect the organisation-scoped API for
          permanent shared records.
        </p>
      </Panel>

      {editing !== null && (
        <Panel
          title={
            editing === "new"
              ? `Add ${title} record`
              : `Edit ${title} record`
          }
        >
          <div className="fm-form-grid">
            {columns.map((column) => (
              <label key={column}>
                {labels[column]}

                {column === "status" ? (
                  <select
                    value={form[column] || ""}
                    onChange={(event) => change(column, event.target.value)}
                  >
                    {(isPayroll
                      ? ["Imported summary", "Reviewed"]
                      : isBudget
                        ? ["Active", "Draft", "Closed"]
                        : [
                            "Pending",
                            "Due soon",
                            "Overdue",
                            "Paid",
                            "Received",
                            "Active",
                            "Inactive",
                          ]
                    ).map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                ) : column === "type" ? (
                  <select
                    value={form[column] || "Bank"}
                    onChange={(event) => change(column, event.target.value)}
                  >
                    <option>Bank</option>
                    <option>Cash</option>
                  </select>
                ) : column === "currency" ? (
                  <select
                    value={form[column] || "INR"}
                    onChange={(event) => change(column, event.target.value)}
                  >
                    <option>INR</option>
                    <option>USD</option>
                    <option>EUR</option>
                  </select>
                ) : (
                  <input
                    type={
                      column === "amount" ||
                      column === "actual" ||
                      column === "headcount"
                        ? "number"
                        : column === "date" || column === "due"
                          ? "date"
                          : column === "period"
                            ? "month"
                            : "text"
                    }
                    min={
                      column === "amount" ||
                      column === "actual" ||
                      column === "headcount"
                        ? "0"
                        : undefined
                    }
                    value={form[column] ?? ""}
                    onChange={(event) => change(column, event.target.value)}
                  />
                )}
              </label>
            ))}
          </div>

          {notice && <p className="fm-inline-notice">{notice}</p>}

          <div className="fm-row-actions">
            <button
              className="fm-button fm-button-secondary"
              onClick={() => setEditing(null)}
            >
              Cancel
            </button>

            <button className="fm-button" onClick={save}>
              Save record
            </button>
          </div>
        </Panel>
      )}

      {notice && editing === null && (
        <p className="fm-inline-notice">{notice}</p>
      )}
    </>
  );
}

function Overview() {
  return (
    <>
      <Head
        title="Financial Overview"
        desc="A consolidated view of cash, performance, obligations and budget position."
      />

      <DemoNote />

      <div className="fm-kpi-grid">
        {[
          ["Available cash", money(DEMO.cash)],
          ["Total revenue", money(DEMO.revenue)],
          ["Operating expenses", money(DEMO.expenses)],
          ["Net cash movement", money(DEMO.revenue - DEMO.expenses)],
          ["Outstanding receivables", money(DEMO.receivables)],
          ["Outstanding payables", money(DEMO.payables)],
          ["Upcoming payroll", money(DEMO.payroll)],
          ["Budget utilisation", `${(DEMO.actual / DEMO.budget * 100).toFixed(1)}%`],
        ].map((item) => (
          <Stat
            key={item[0]}
            label={item[0]}
            value={item[1]}
            note="Illustrative sample"
          />
        ))}
>>>>>>> 37777d8c0d0663aa663aa5f94d2dccc823154411
      </div>

      <div className="fm-two-col">
        <Panel title="Revenue and expense trend">
          {movement.length ? <>
            <div className="fm-bars">
              {movement.map((item) => (
                <div className="fm-bar-group" key={item.period}>
                  <div className="fm-bar-pair">
                    <i title={`Inflow ${money(item.total_inflow, currency)}`} style={{ height: `${Math.max(2, Number(item.total_inflow || 0) / maxMovement * 100)}%` }} />
                    <i className="expense" title={`Outflow ${money(item.total_outflow, currency)}`} style={{ height: `${Math.max(2, Number(item.total_outflow || 0) / maxMovement * 100)}%` }} />
                  </div>
                  <small>{item.period}</small>
                </div>
              ))}
            </div>
            <div className="fm-legend"><span>Inflows</span><span>Outflows</span></div>
          </> : <p className="fm-empty">No Data Engineer cash-movement periods are available yet.</p>}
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

<<<<<<< HEAD
function Forecast({ user }) {
  const { analytics, loading, error, refresh } = useFinanceSnapshot(user);
  const forecast = analytics?.forecast;
  const movement = analytics?.cash_movement || [];

  return (
    <>
      <Head title="Cash Flow Forecast" desc="Cash-movement analytics supplied by the backend Data Engineer integration." action={<button className="fm-button fm-button-secondary" onClick={refresh} disabled={loading}>{loading ? "Refreshing..." : "Refresh data"}</button>} />
      {error && <p className="fm-warning">{error}</p>}
      <Panel title="Historical cash movement">
        {loading ? <p className="fm-muted">Loading analytics...</p> : movement.length ? (
          <div className="fm-table-wrap"><table className="fm-table"><thead><tr><th>Period</th><th>Total inflow</th><th>Total outflow</th><th>Net cash movement</th><th>Non-operating net</th></tr></thead><tbody>{movement.map((item) => <tr key={item.period}><td>{item.period}</td><td>{item.total_inflow}</td><td>{item.total_outflow}</td><td>{item.net_cash_movement}</td><td>{item.non_operating_net}</td></tr>)}</tbody></table></div>
        ) : <p className="fm-empty">No cash-movement data returned by the backend.</p>}
=======
function Forecast() {
  const [days, setDays] = useState(30);
  const [opening, setOpening] = useState(500000);
  const [inflow, setInflow] = useState(200000);
  const [payroll, setPayroll] = useState(300000);
  const [other, setOther] = useState(50000);
  const [suppliers, setSuppliers] = useState(100000);

  const scaleDays = Number(days) / 30;
  const scaledInflow = Math.round(Number(inflow) * scaleDays);
  const scaledPayroll = Math.round(Number(payroll) * scaleDays);
  const scaledOther = Math.round(Number(other) * scaleDays);
  const scaledSuppliers = Math.round(Number(suppliers) * scaleDays);
  const closing =
    Number(opening) +
    scaledInflow -
    scaledPayroll -
    scaledOther -
    scaledSuppliers;

  return (
    <>
      <Head
        title="Cash Flow Forecast"
        desc="Review a forecast period and adjust assumptions to see the arithmetic impact."
      />

      <DemoNote />

      <Panel title="Forecast assumptions">
        <div className="fm-form-grid">
          {[
            ["Forecast period", days, (v) => setDays(Number(v)), "select"],
            ["Opening cash (₹)", opening, setOpening],
            ["Expected collections (₹)", inflow, setInflow],
            ["Payroll (₹)", payroll, setPayroll],
            ["Other expenses (₹)", other, setOther],
            ["Supplier bills (₹)", suppliers, setSuppliers],
          ].map(([label, value, setter, type]) => (
            <label key={label}>
              {label}

              {type === "select" ? (
                <select
                  value={value}
                  onChange={(event) => setter(Number(event.target.value))}
                >
                  {[7, 30, 60, 90].map((number) => (
                    <option key={number} value={number}>
                      {number} days
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="number"
                  min="0"
                  value={value}
                  onChange={(event) => setter(event.target.value)}
                />
              )}
            </label>
          ))}
        </div>

        <div className="fm-calc">
          {[
            ["Opening cash", money(opening)],
            ["+ Expected collections", money(scaledInflow)],
            ["− Payroll", money(scaledPayroll)],
            ["− Other expenses", money(scaledOther)],
            ["− Supplier bills", money(scaledSuppliers)],
            [`Projected closing · ${days} days`, money(closing)],
          ].map((item) => (
            <div key={item[0]}>
              <span>{item[0]}</span>
              <b>{item[1]}</b>
            </div>
          ))}
        </div>

        <p className="fm-muted">
          Illustrative arithmetic only. A real forecast needs dated cash
          movements, verified balances, assumptions, source records, lowest
          projected balance and negative-cash dates.
        </p>
>>>>>>> 37777d8c0d0663aa663aa5f94d2dccc823154411
      </Panel>
      <Panel title="Forecast availability">
        <p className="fm-muted">The backend currently returns a forecast estimate, but its integration does not yet receive actual opening account balances, receivables, payables or dated payroll obligations. To avoid presenting an incomplete estimate as a reliable company forecast, projected closing cash and lowest-balance figures are not displayed here.</p>
        <div className="fm-result"><span>Data Engineer response</span><b>{forecast ? "Received" : "Not available"}</b></div>
        <div className="fm-result"><span>Forecast window</span><b>{forecast?.forecast_window_days ? `${forecast.forecast_window_days} days` : "—"}</b></div>
        <div className="fm-result"><span>Receivables / payables inputs</span><b>Not connected</b></div>
      </Panel>
    </>
  );
}

function Simulator() {
  return (
    <BackendUnavailable
      title="What-if Simulator"
      desc="Compare independent financial scenarios."
      reason="The current backend exposes transaction analytics and a baseline forecast, but no scenario endpoint to persist assumptions or calculate scenario overrides. Demo numbers have been removed to avoid confusing them with company financial data."
    />
  );
}

function Assistant({ user }) {
  const [q, setQ] = useState("");
  const [history, setHistory] = useState([]);
  const [conversationId, setConversationId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [orgIdState, setOrgIdState] = useState(null);
  const pickOrg = (u) => { const o = u?.organizations?.[0] ?? u?.organisations?.[0] ?? u?.memberships?.[0]; const v = o?.organization_id ?? o?.organisation_id ?? o?.organization?.id ?? o?.id ?? u?.organization_id ?? u?.organisation_id ?? u?.organization?.id; return v ? String(v) : null; };
  const resolveOrgId = async () => { const a = pickOrg(user); if (a) return a; if (orgIdState) return orgIdState; try { const pr = await apiRequest("/accounts/profile/"); const b = pickOrg(pr?.user ?? pr) ?? (pr?.organizations?.[0]?.id ? String(pr.organizations[0].id) : null); if (b) { setOrgIdState(b); return b; } } catch (_) {} return "1"; };
  const extractReply = (data) => {
    if (!data) return "No response received from AI CFO Assistant.";
    if (Array.isArray(data.messages)) {
      const m = data.messages.filter((x) => x.sender === "assistant");
      const last = m[m.length - 1];
      if (last?.content) return last.content;
    }
    return data.answer || data.content || data.reply || "Response received.";
  };
  const extractSources = (data) => {
    if (Array.isArray(data?.messages)) {
      const m = data.messages.filter((x) => x.sender === "assistant");
      const last = m[m.length - 1];
      if (Array.isArray(last?.source_references)) return last.source_references;
    }
    return Array.isArray(data?.source_references) ? data.source_references : [];
  };
  const send = async (presetQuestion) => {
    const orgId = await resolveOrgId();
    const promptText = (typeof presetQuestion === "string" ? presetQuestion : q).trim();
    if (!promptText || loading) return;
    setLoading(true);
    if (typeof presetQuestion !== "string") setQ("");
    try {
      const data = await apiRequest("/ai/ask/", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Organisation-ID": orgId },
        body: JSON.stringify({ question: promptText, ...(conversationId ? { conversation_id: conversationId } : {}) }),
      });
      if (data?.id) setConversationId(data.id);
      setHistory((cur) => [...cur, { q: promptText, answer: extractReply(data), sources: extractSources(data) }]);
    } catch (err) {
      setHistory((cur) => [...cur, { q: promptText, answer: err?.message || "Unable to reach AI CFO Assistant endpoint.", sources: [] }]);
    } finally {
      setLoading(false);
    }
  };
  return (
    <>
      <Head title="AI CFO Assistant" desc="Ask financial questions with answers grounded in authorised company data." />
      <Panel title="Financial decision support">
        <div className="fm-chat-intro"><div className="fm-chat-icon">AI</div><div><b>Auron CFO Copilot</b><p>Live forecast, payroll affordability, and cash scenario answers</p></div></div>
        <div className="fm-prompts">{
          ["What is our current cash position?", "What is the opening cash position?", "How much is required for December payroll?", "What other payments are expected?", "How much customer collection is expected?", "What will the projected closing balance be?", "What happens if customer collections are delayed?", "What happens if collections are only 50% of expected?", "What happens if payroll increases by 10%?", "What is the lowest projected cash balance?", "Which dates require management attention?"].map((item) => (<button key={item} type="button" disabled={loading} onClick={() => { setQ(item); send(item); }}>{item}</button>))
        }</div>
        <div className="fm-chat-history">{
          history.map((item, index) => (<div className="fm-message" key={index}><b>You</b><p>{item.q}</p><b>Auron CFO Copilot</b><p style={{ whiteSpace: "pre-line" }}>{item.answer}</p>{item.sources?.length > 0 && (<small>Sources: {item.sources.map((s) => s.reference_label || s.source_type).join(", ")}</small>)}</div>))
        }</div>
        <div className="fm-chat-input">
          <input value={q} disabled={loading} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Ask a financial question..." />
          <button type="button" className="fm-button" disabled={loading} onClick={() => send()}>{loading ? "Asking..." : "Send"}</button>
        </div>
      </Panel>
    </>
  );
}
function Reports() {
  const reports = [
    "Financial overview",
    "Cash position",
    "7 / 30 / 60 / 90-day forecasts",
    "Revenue summary",
    "Expense summary",
    "Receivables ageing",
    "Payables ageing",
    "Payroll cost summary",
    "Budget versus actual",
    "Department spending",
    "Cash runway",
    "Scenario comparison",
    "Financial health summary",
    "Monthly management report",
  ];

  const [report, setReport] = useState(reports[0]);
  const [period, setPeriod] = useState("2026-11");

  return (
    <>
      <Head
        title="Reports"
        desc="Select a management report and export a clearly labelled sample manifest."
      />

      <DemoNote />

      <Panel title="Report generation">
        <div className="fm-form-grid">
          <label>
            Report type
            <select
              value={report}
              onChange={(event) => setReport(event.target.value)}
            >
              {reports.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </label>

          <label>
            Reporting period
            <input
              type="month"
              value={period}
              onChange={(event) => setPeriod(event.target.value)}
            />
          </label>

          <label>
            Format
            <select defaultValue="CSV">
              <option>CSV</option>
              <option disabled>PDF · requires report service</option>
              <option disabled>Excel · requires report service</option>
            </select>
          </label>
        </div>

        <button
          className="fm-button"
          onClick={() =>
            exportCSV(
              "auron-report-manifest.csv",
              [
                "Report",
                "Period",
                "Currency",
                "Data classification",
                "Generated on",
              ],
              [[
                report,
                period,
                "INR",
                "Live workspace export",
                new Date().toISOString(),
              ]]
            )
          }
        >
          Download CSV manifest
        </button>

        <p className="fm-muted">
          This exports report metadata only, not calculated financial report
          content. Secure PDF/Excel/CSV report generation requires backend data
          and export services.
        </p>
      </Panel>

      <Panel title="Available report catalogue">
        <div className="fm-report-grid">
          {reports.map((item) => (
            <button
              className={report === item ? "fm-report active" : "fm-report"}
              key={item}
              onClick={() => setReport(item)}
            >
              {item}
              <span>›</span>
            </button>
          ))}
        </div>
      </Panel>
    </>
  );
}

function Alerts() {
  const [items, setItems] = useState([
    {
      id: 1,
      title: "Supplier payment approaching",
      detail: "Northstar Supplies · ₹60,000  · alert",
      level: "warning",
      read: false,
    },
    {
      id: 2,
      title: "Overdue customer invoice",
      detail: "Bluewave Retail · ₹50,000  · alert",
      level: "danger",
      read: false,
    },
    {
      id: 3,
      title: "Forecast requires review",
      detail: "Confirm expected collections before relying on projected cash.",
      level: "info",
      read: true,
    },
  ]);

  return (
    <>
      <Head
        title="Alerts & Notifications"
        desc="Review alerts and mark sample notifications as read."
      />

      <DemoNote />

      <div className="fm-alert-list">
        {items.map((item) => (
          <article
            className={`fm-alert ${item.level}`}
            key={item.id}
          >
            <div>
              <b>{item.title}</b>
              <p>{item.detail}</p>
              <small>{item.read ? "Read" : "Unread · alert"}</small>
            </div>

            <button
              className="fm-button fm-button-secondary"
              onClick={() =>
                setItems((current) =>
                  current.map((row) =>
                    row.id === item.id
                      ? { ...row, read: !row.read }
                      : row
                  )
                )
              }
            >
              {item.read ? "Mark unread" : "Mark read"}
            </button>
          </article>
        ))}
      </div>

      <p className="fm-muted">
        Live alert creation, threshold configuration, assignment and
        deduplication require notification APIs.
      </p>
    </>
  );
}

function Subscription() {
  const [plan, setPlan] = useState("Growth");

  return (
    <>
      <Head
        title="Subscription & Billing"
        desc="Review plan options and the usage dimensions that the product must enforce."
      />

      <DemoNote />

      <Panel title="Plan comparison">
        <div className="fm-plan-grid">
          {[
            ["Starter", "₹1,499 / month"],
            ["Growth", "₹3,999 / month"],
            ["Business", "₹9,999 / month"],
            ["Enterprise", "Custom pricing"],
          ].map(([name, price]) => (
            <button
              key={name}
              className={plan === name ? "fm-plan active" : "fm-plan"}
              onClick={() => setPlan(name)}
            >
              <b>{name}</b>
              <strong>{price}</strong>
              <span>
                {plan === name ? "Selected for preview" : "Select plan"}
              </span>
            </button>
          ))}
        </div>

        <p className="fm-muted">
          Selected plan preview: {plan}. No payment, renewal or plan change is
          performed from this screen.
        </p>
      </Panel>

      <Panel title="Usage and entitlement dimensions">
        <div className="fm-kpi-grid">
          {[
            ["Active users", "API required"],
            ["Monthly imports", "API required"],
            ["AI usage", "API required"],
            ["Storage", "API required"],
          ].map((item) => (
            <Stat
              key={item[0]}
              label={item[0]}
              value="—"
              note={item[1]}
            />
          ))}
        </div>

        <ul className="fm-checks">
          <li>Maximum users and organisation seats</li>
          <li>Monthly import volume and storage</li>
          <li>Forecast and advanced scenario access</li>
          <li>Report export limits and AI usage</li>
          <li>Renewal, expiry and retention policy</li>
        </ul>

        <p className="fm-warning">
          Subscription entitlements must be enforced server-side. Frontend
          selection is not billing or security enforcement.
        </p>
      </Panel>
    </>
  );
}

/* ORGANISATION ONBOARDING */

function Onboarding({ user }) {
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Logo upload states
  const [showLogoUpload, setShowLogoUpload] = useState(false);
  const [logoFile, setLogoFile] = useState(null);
  const [logoPreview, setLogoPreview] = useState("");
  const [uploadingLogo, setUploadingLogo] = useState(false);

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

  const fetchOnboardingProgress = async () => {
    if (!organizationId) {
      setError("Organisation ID not found.");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      const data = await apiRequest(
        `/accounts/onboarding-progress/?organization_id=${encodeURIComponent(
          organizationId
        )}`
      );

      setProgress(data);

    } catch (err) {
      setError(
        err.message || "Unable to load onboarding progress."
      );

    } finally {
      setLoading(false);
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
  // SELECT ORGANIZATION LOGO
  // --------------------------------------------------

  const handleLogoChange = (event) => {
    const file = event.target.files?.[0];

    if (!file) return;

    const allowedTypes = [
      "image/png",
      "image/jpeg",
    ];

    // Validate image type
    if (!allowedTypes.includes(file.type)) {
      setError("Please select a PNG or JPG image.");
      event.target.value = "";
      return;
    }

    // Validate image size (5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setError("Logo size must be less than 5 MB.");
      event.target.value = "";
      return;
    }

    // Revoke previous preview URL
    if (logoPreview) {
      URL.revokeObjectURL(logoPreview);
    }

    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setError("");
  };

  // --------------------------------------------------
  // UPLOAD ORGANIZATION LOGO
  // --------------------------------------------------

  const handleLogoUpload = async () => {
    if (!logoFile) {
      setError("Please select a logo first.");
      return;
    }

    if (!organizationId) {
      setError("Organisation ID not found.");
      return;
    }

    try {
      setUploadingLogo(true);
      setError("");

      // Create FormData
      const formData = new FormData();

      formData.append("logo", logoFile);

      // Send image to Django backend
      await apiRequest(
        `/organizations/logo/?organization_id=${encodeURIComponent(
          organizationId
        )}`,
        {
          method: "POST",
          body: formData,
        }
      );

      // Clear preview URL
      if (logoPreview) {
        URL.revokeObjectURL(logoPreview);
      }

      setLogoFile(null);
      setLogoPreview("");
      setShowLogoUpload(false);

      // Refresh onboarding progress
      await fetchOnboardingProgress();

      alert("Organisation logo uploaded successfully!");

    } catch (err) {
      setError(
        err.message || "Unable to upload organisation logo."
      );

    } finally {
      setUploadingLogo(false);
    }
  };

  // --------------------------------------------------
  // CLEANUP PREVIEW URL
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      if (logoPreview) {
        URL.revokeObjectURL(logoPreview);
      }
    };
  }, [logoPreview]);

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

  // --------------------------------------------------
  // MAIN ONBOARDING UI
  // --------------------------------------------------

  return (
    <>
      <Head
        title="Organisation Onboarding"
        desc="Track the key setup information needed before opening the financial workspace."
      />

      {/* KPI CARDS */}

      <div className="fm-kpi-grid">

        <Stat
          label="Organisation"
          value={progress.organization_name}
          note="Current organisation"
        />

        <Stat
          label="Setup progress"
          value={`${progress.progress_percentage}%`}
          note="Live backend progress"
        />

        <Stat
          label="Completed items"
          value={`${progress.completed_items}/${progress.total_items}`}
          note="Checklist completion"
        />

        <Stat
          label="Pending items"
          value={
            progress.total_items - progress.completed_items
          }
          note="Remaining setup tasks"
        />

      </div>

      {/* ORGANISATION CHECKLIST */}

      <Panel title="Organisation setup checklist">

        <div className="fm-progress-label">
          <span>Overall setup progress</span>

          <b>
            {progress.progress_percentage}%
          </b>
        </div>

        <div className="fm-progress">
          <i
            style={{
              width: `${progress.progress_percentage}%`,
            }}
          />
        </div>

        <div className="fm-onboard-grid">

          {progress.checklist.map((item, index) => (
            <div
              className="fm-onboard-item"
              key={item.key}
            >

              <span>
                <b>
                  {String(index + 1).padStart(2, "0")}
                </b>

                {item.title}
              </span>

              {item.key === "organization_logo" &&
              !item.completed ? (

                <button
                  type="button"
                  className="fm-button fm-button-secondary"
                  onClick={() => {
                    setError("");
                    setShowLogoUpload(true);
                  }}
                >
                  Upload logo
                </button>

              ) : (

                <strong
                  className={
                    item.completed
                      ? "fm-status-completed"
                      : "fm-status-pending"
                  }
                >
                  {item.completed
                    ? "✓ Completed"
                    : "Pending"}
                </strong>

              )}

            </div>
          ))}

        </div>

      </Panel>

      {/* LOGO UPLOAD PANEL */}

      {showLogoUpload && (

        <Panel title="Upload organisation logo">

          <div className="fm-logo-upload">

            <p className="fm-muted">
              Select your organisation logo.
              PNG or JPG, maximum 5 MB.
            </p>

            {/* IMAGE INPUT */}

            <input
              type="file"
              accept="image/png,image/jpeg"
              onChange={handleLogoChange}
              disabled={uploadingLogo}
            />

            {/* IMAGE PREVIEW */}

            {logoPreview && (

              <div className="fm-logo-preview">

                <img
                  src={logoPreview}
                  alt="Organisation logo preview"
                />

              </div>

            )}

            {/* ERROR MESSAGE */}

            {error && (

              <p className="fm-inline-notice">
                {error}
              </p>

            )}

            {/* ACTION BUTTONS */}

            <div className="fm-row-actions">

              <button
                type="button"
                className="fm-button fm-button-secondary"
                disabled={uploadingLogo}
                onClick={() => {

                  if (logoPreview) {
                    URL.revokeObjectURL(logoPreview);
                  }

                  setShowLogoUpload(false);
                  setLogoFile(null);
                  setLogoPreview("");
                  setError("");

                }}
              >
                Cancel
              </button>

              <button
                type="button"
                className="fm-button"
                disabled={!logoFile || uploadingLogo}
                onClick={handleLogoUpload}
              >
                {uploadingLogo
                  ? "Uploading..."
                  : "Save logo"}
              </button>

            </div>

          </div>

        </Panel>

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
  const { transactions, accounts, openingBalances, analytics, loading, error, refresh } = useFinanceSnapshot(user);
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

/* ROUTE CONTENT */

function Content({ path, user }) {
  const route = routes.find((item) => item[0] === path) || routes[0];

  if (path === "/financial-overview") return <Overview user={user} />;
  if (path === "/cash-forecast") return <Forecast user={user} />;
  if (path === "/simulator") return <Simulator />;
  if (path === "/ai-assistant") return <Assistant user={user} />;
  if (path === "/reports") return <Reports />;
  if (path === "/alerts") return <Alerts />;
  if (path === "/subscription") return <Subscription />;
  if (path === "/onboarding") return <Onboarding user={user} />;
  if (path === "/audit-logs") return <AuditLogs />;
  if (path === "/financial-health") return <Health user={user} />;
  if (path === "/import-preview") return <ImportGuide />;

  if (["/bank-accounts", "/revenue", "/expenses"].includes(path)) {
    return <LiveFinanceRegister path={path} title={route[1]} desc={route[2]} user={user} />;
  }

  if (["/receivables", "/payables", "/payroll", "/budgets"].includes(path)) {
    return <BackendUnavailable title={route[1]} desc={route[2]} reason="The current Django backend does not yet expose the corresponding receivables, payables, payroll or budget records API. These sections will show live records when those backend modules are implemented." />;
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
