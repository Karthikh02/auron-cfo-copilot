import { useState } from "react";
import { Link } from "react-router-dom";
import "./OverviewModernBoard.css";

const PERIOD_CURVES = {
  DAILY: {
    inflow: "M 0 92 C 45 78, 85 84, 130 62 C 175 40, 215 68, 260 44 C 290 28, 315 54, 340 32",
    outflow: "M 0 100 C 45 90, 85 74, 130 82 C 175 90, 215 54, 260 66 C 290 74, 315 60, 340 52",
  },
  WEEKLY: {
    inflow: "M 0 96 C 45 72, 85 64, 130 76 C 175 88, 215 44, 260 34 C 290 26, 315 42, 340 24",
    outflow: "M 0 104 C 45 86, 85 92, 130 68 C 175 48, 215 74, 260 58 C 290 48, 315 64, 340 46",
  },
  MONTHLY: {
    inflow: "M 0 102 C 45 80, 85 88, 130 58 C 175 32, 215 62, 260 36 C 290 18, 315 48, 340 20",
    outflow: "M 0 106 C 45 92, 85 72, 130 84 C 175 94, 215 50, 260 64 C 290 74, 315 54, 340 42",
  },
  YEARLY: {
    inflow: "M 0 108 C 50 88, 95 70, 145 52 C 195 36, 240 28, 290 18 L 340 12",
    outflow: "M 0 112 C 50 98, 95 86, 145 74 C 195 62, 240 52, 290 44 L 340 36",
  },
};

export default function OverviewModernBoard() {
  const [period, setPeriod] = useState("MONTHLY");
  const [search, setSearch] = useState("");
  const curve = PERIOD_CURVES[period];

  const rows = [
    { id: "TXN-1042", title: "Client Retainer — Acme", date: "Today", amount: "₹1,25,000", status: "Received" },
    { id: "TXN-1041", title: "Monthly Payroll Batch", date: "Yesterday", amount: "₹3,00,000", status: "Scheduled" },
    { id: "TXN-1040", title: "Cloud & SaaS Ops", date: "2 days ago", amount: "₹42,500", status: "Paid" },
  ].filter((r) => r.title.toLowerCase().includes(search.toLowerCase()) || r.id.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="omb-wrap">
      {/* TOP 4 COLORFUL GRADIENT CARDS */}
      <div className="omb-top-grid">
        <div className="omb-grad-card purple">
          <span className="omb-grad-icon">₹</span>
          <div>
            <strong>₹5,80,200</strong>
            <small>Available Cash</small>
          </div>
        </div>
        <div className="omb-grad-card blue">
          <span className="omb-grad-icon">▲</span>
          <div>
            <strong>₹1,37,500</strong>
            <small>Total Revenue</small>
          </div>
        </div>
        <div className="omb-grad-card red">
          <span className="omb-grad-icon">▤</span>
          <div>
            <strong>₹69,300</strong>
            <small>Operating Expenses</small>
          </div>
        </div>
        <div className="omb-grad-card orange">
          <span className="omb-grad-icon">⇄</span>
          <div>
            <strong>₹68,200</strong>
            <small>Net Cash Movement</small>
          </div>
        </div>
      </div>

      {/* MIDDLE ROW: WAVE CHART + DONUT ANALYTICS */}
      <div className="omb-mid-grid">
        <section className="omb-card">
          <div className="omb-card-head">
            <div>
              <h3>Dashboard</h3>
              <small>Overview of latest Month</small>
            </div>
            <div className="omb-tabs">
              {Object.keys(PERIOD_CURVES).map((p) => (
                <button
                  key={p}
                  type="button"
                  className={period === p ? "active" : ""}
                  onClick={() => setPeriod(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="omb-chart-split">
            <div className="omb-chart-stats">
              <div>
                <strong>₹1,37,500</strong>
                <small>Current Month Revenue</small>
              </div>
              <div>
                <strong>13</strong>
                <small>Saved Transactions</small>
              </div>
              <Link to="/financial-overview" className="omb-summary-btn">
                Financial Overview →
              </Link>
            </div>

            <div className="omb-wave-wrap">
              <svg viewBox="0 0 340 120" preserveAspectRatio="none" className="omb-wave-svg">
                <defs>
                  <linearGradient id="ombRedGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e53935" stopOpacity="0.32" />
                    <stop offset="100%" stopColor="#e53935" stopOpacity="0.02" />
                  </linearGradient>
                  <linearGradient id="ombOrangeGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.02" />
                  </linearGradient>
                </defs>
                <path d={`${curve.inflow} L 340 120 L 0 120 Z`} fill="url(#ombRedGrad)" />
                <path d={`${curve.outflow} L 340 120 L 0 120 Z`} fill="url(#ombOrangeGrad)" />
                <path d={curve.inflow} fill="none" stroke="#e53935" strokeWidth="2.8" strokeLinecap="round" className="omb-draw" />
                <path d={curve.outflow} fill="none" stroke="#f59e0b" strokeWidth="2.4" strokeLinecap="round" className="omb-draw" />
              </svg>
              <div className="omb-x-axis">
                <span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span>
              </div>
            </div>
          </div>

          <div className="omb-mini-strip">
            <div><span className="dot red" /><div><small>Cash Balance</small><b>₹5,80,200</b></div></div>
            <div><span className="dot purple" /><div><small>Payroll Ratio</small><b>36.36%</b></div></div>
            <div><span className="dot blue" /><div><small>Forecast 30D</small><b>₹6,85,000</b></div></div>
            <div><span className="dot orange" /><div><small>Runway</small><b>14.4 mo</b></div></div>
          </div>
        </section>

        <section className="omb-card omb-analytics-card">
          <div className="omb-card-head">
            <h3>Analytics</h3>
            <Link to="/financial-health">Details →</Link>
          </div>
          <div className="omb-donut-box">
            <div className="omb-donut">
              <div>
                <strong>80%</strong>
                <small>Health</small>
              </div>
            </div>
          </div>
          <div className="omb-donut-legend">
            <span><i className="c-purple" /> Inflows</span>
            <span><i className="c-orange" /> Outflows</span>
            <span><i className="c-red" /> Reserves</span>
          </div>
        </section>
      </div>

      {/* BOTTOM ROW: RECENT ACTIVITIES + TRANSACTIONS TABLE */}
      <div className="omb-bot-grid">
        <section className="omb-card">
          <div className="omb-card-head">
            <h3>Recent Activities</h3>
            <Link to="/audit-logs">View all</Link>
          </div>
          <div className="omb-timeline">
            <div><small>40 mins ago</small><b>Forecast Updated</b><span>30-day cash projection refreshed</span></div>
            <div><small>2 hours ago</small><b>Import Validated</b><span>CSV bank statement processed</span></div>
            <div><small>1 day ago</small><b>AI Insight Ready</b><span>December payroll affordability checked</span></div>
          </div>
        </section>

        <section className="omb-card">
          <div className="omb-card-head">
            <div>
              <h3>Recent Transactions</h3>
              <small>Overview of latest month</small>
            </div>
            <input
              type="text"
              className="omb-search"
              placeholder="Search..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <table className="omb-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>DESCRIPTION</th>
                <th>DATE</th>
                <th>AMOUNT</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{r.id}</td>
                  <td>{r.title}</td>
                  <td>{r.date}</td>
                  <td><b>{r.amount}</b></td>
                  <td><span className={`omb-badge ${r.status.toLowerCase()}`}>{r.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </div>
  );
}
