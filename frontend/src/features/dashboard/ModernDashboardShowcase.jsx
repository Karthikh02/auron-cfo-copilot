import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./ModernDashboardShowcase.css";

const TIMEFRAMES = {
  "1M": {
    badge: "₹12.5L",
    income: "M 0 88 C 50 76, 95 62, 145 54 C 195 46, 240 56, 290 36 L 290 110 L 0 110 Z",
    incomeLine: "M 0 88 C 50 76, 95 62, 145 54 C 195 46, 240 56, 290 36",
    expenseLine: "M 0 96 C 50 88, 95 82, 145 78 C 195 74, 240 68, 290 58",
  },
  "3M": {
    badge: "₹34.2L",
    income: "M 0 92 C 50 82, 95 70, 145 50 C 195 42, 240 34, 290 22 L 290 110 L 0 110 Z",
    incomeLine: "M 0 92 C 50 82, 95 70, 145 50 C 195 42, 240 34, 290 22",
    expenseLine: "M 0 98 C 50 92, 95 84, 145 72 C 195 66, 240 58, 290 48",
  },
  "6M": {
    badge: "₹68.4L",
    income: "M 0 96 C 50 84, 95 66, 145 58 C 195 48, 240 30, 290 18 L 290 110 L 0 110 Z",
    incomeLine: "M 0 96 C 50 84, 95 66, 145 58 C 195 48, 240 30, 290 18",
    expenseLine: "M 0 100 C 50 94, 95 86, 145 76 C 195 70, 240 54, 290 44",
  },
  "1Y": {
    badge: "₹1.42Cr",
    income: "M 0 98 C 50 86, 95 68, 145 48 C 195 36, 240 24, 290 12 L 290 110 L 0 110 Z",
    incomeLine: "M 0 98 C 50 86, 95 68, 145 48 C 195 36, 240 24, 290 12",
    expenseLine: "M 0 102 C 50 94, 95 84, 145 74 C 195 64, 240 52, 290 40",
  },
};

export default function ModernDashboardShowcase() {
  const [tf, setTf] = useState("1M");
  const [prompt, setPrompt] = useState("");
  const navigate = useNavigate();
  const active = TIMEFRAMES[tf];

  const handleAsk = (e) => {
    e.preventDefault();
    navigate("/ai-assistant", { state: { initialPrompt: prompt } });
  };

  return (
    <div className="mds-wrap">
      {/* TOP 4 SPARKLINE KPI CARDS */}
      <div className="mds-kpi-row">
        <article className="mds-kpi-card">
          <div className="mds-kpi-top">
            <span className="mds-kpi-icon red">₹</span>
            <div>
              <small>Total Revenue</small>
              <strong>₹12,50,000</strong>
            </div>
          </div>
          <div className="mds-kpi-foot">
            <span className="pos">↑ +12.5%</span>
            <svg viewBox="0 0 80 24" className="mds-spark red">
              <path d="M 2 20 Q 20 14, 38 16 T 78 4" fill="none" strokeWidth="2.2" />
            </svg>
          </div>
        </article>

        <article className="mds-kpi-card">
          <div className="mds-kpi-top">
            <span className="mds-kpi-icon purple">▤</span>
            <div>
              <small>Total Expenses</small>
              <strong>₹8,20,000</strong>
            </div>
          </div>
          <div className="mds-kpi-foot">
            <span className="pos">↑ +8.3%</span>
            <svg viewBox="0 0 80 24" className="mds-spark purple">
              <path d="M 2 18 Q 22 16, 42 12 T 78 6" fill="none" strokeWidth="2.2" />
            </svg>
          </div>
        </article>

        <article className="mds-kpi-card">
          <div className="mds-kpi-top">
            <span className="mds-kpi-icon green">▲</span>
            <div>
              <small>Net Profit</small>
              <strong>₹4,30,000</strong>
            </div>
          </div>
          <div className="mds-kpi-foot">
            <span className="pos">↑ +18.7%</span>
            <svg viewBox="0 0 80 24" className="mds-spark green">
              <path d="M 2 21 Q 24 15, 44 10 T 78 3" fill="none" strokeWidth="2.2" />
            </svg>
          </div>
        </article>

        <article className="mds-kpi-card">
          <div className="mds-kpi-top">
            <span className="mds-kpi-icon blue">⇄</span>
            <div>
              <small>Cash Flow</small>
              <strong>₹4,10,000</strong>
            </div>
          </div>
          <div className="mds-kpi-foot">
            <span className="pos">↑ +15.2%</span>
            <svg viewBox="0 0 80 24" className="mds-spark blue">
              <path d="M 2 19 Q 20 18, 40 11 T 78 5" fill="none" strokeWidth="2.2" />
            </svg>
          </div>
        </article>
      </div>

      {/* MIDDLE ROW: CASH FLOW AREA CHART + AI COPILOT */}
      <div className="mds-mid-row">
        <section className="mds-chart-card">
          <div className="mds-card-head">
            <div>
              <h3>Cash Flow Overview</h3>
              <div className="mds-legend">
                <span><i className="dot-red" /> Income</span>
                <span><i className="dot-gray" /> Expenses</span>
              </div>
            </div>
            <div className="mds-tf-pills">
              {Object.keys(TIMEFRAMES).map((k) => (
                <button
                  key={k}
                  type="button"
                  className={tf === k ? "active" : ""}
                  onClick={() => setTf(k)}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="mds-area-wrap">
            <span className="mds-peak-badge">{active.badge}</span>
            <svg viewBox="0 0 290 112" preserveAspectRatio="none" className="mds-area-svg">
              <defs>
                <linearGradient id="mdsAreaRed" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#e53935" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="#e53935" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={active.income} fill="url(#mdsAreaRed)" />
              <path d={active.incomeLine} fill="none" stroke="#ff4d4d" strokeWidth="2.6" />
              <path d={active.expenseLine} fill="none" stroke="#94a3b8" strokeWidth="2" strokeDasharray="3 3" />
            </svg>
            <div className="mds-x-labels">
              <span>Jun</span><span>Jul</span><span>Aug</span><span>Sep</span><span>Oct</span><span>Nov</span>
            </div>
          </div>
        </section>

        <section className="mds-ai-card">
          <div className="mds-card-head">
            <h3>✧ Auron CFO Copilot</h3>
            <span className="mds-online"><i /> Online</span>
          </div>
          <div className="mds-ai-bubble">
            Your cash flow is up by <b>12.5%</b> this month. 7–90 day runway remains healthy.
          </div>
          <form onSubmit={handleAsk} className="mds-ai-form">
            <input
              type="text"
              placeholder="Ask anything about your finances..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
            <button type="submit" aria-label="Ask AI CFO">➤</button>
          </form>
        </section>
      </div>

      {/* BOTTOM ROW: DONUT + ACTIVITY + SUBSCRIPTION */}
      <div className="mds-bot-row">
        <section className="mds-bot-card">
          <h3>Top Expenses</h3>
          <div className="mds-donut-wrap">
            <div className="mds-donut">
              <div>
                <strong>₹8.2L</strong>
                <small>Total</small>
              </div>
            </div>
            <ul>
              <li><span><i className="c1" /> Operations</span><b>45%</b></li>
              <li><span><i className="c2" /> Salaries</span><b>30%</b></li>
              <li><span><i className="c3" /> Marketing</span><b>15%</b></li>
              <li><span><i className="c4" /> Others</span><b>10%</b></li>
            </ul>
          </div>
        </section>

        <section className="mds-bot-card">
          <div className="mds-card-head">
            <h3>Recent Activity</h3>
            <Link to="/transactions">View All →</Link>
          </div>
          <div className="mds-activity-list">
            <div><i className="ok">✓</i><span>Payment received – ₹3,999</span><small>2h ago</small></div>
            <div><i className="info">⌁</i><span>New forecast generated</span><small>3h ago</small></div>
            <div><i className="org">●</i><span>Organisation synced</span><small>1d ago</small></div>
          </div>
        </section>

        <section className="mds-bot-card">
          <div className="mds-card-head">
            <h3>Subscription Plans</h3>
            <Link to="/subscription">View Plans →</Link>
          </div>
          <div className="mds-mini-plans">
            <div><small>Starter</small><b>₹1,499/mo</b></div>
            <div className="active"><small>Growth</small><b>₹3,999/mo</b></div>
            <div><small>Business</small><b>₹9,999/mo</b></div>
          </div>
        </section>
      </div>
    </div>
  );
}
