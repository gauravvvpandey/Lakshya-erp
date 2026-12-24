"use client";
import { useEffect, useState } from "react";
import {
  Plus,
  Download,
  CheckCircle2,
  AlertCircle,
  IndianRupee,
  Wallet,
  ReceiptText,
  TrendingUp,
  RotateCcw,
  Ban,
} from "lucide-react";
import { money, fmt, months, EXPENSE_CATEGORIES, PAYMENT_MODES } from "../data";
import { boards, grades, groupName, bills, upcomingBills } from "../cycles";
import { paymentStatus } from "../payment-plan";

export default function FeesFinanceView({
  students,
  allFees,
  expenses,
  month,
  setMonth,
  now,
  isOwner,
  busy,
  initialTab = "collection",
  initialFilter = "month",
  show,
  save,
  recordActions,
  profile,
  exportCsv,
}) {
  const [tab, setTab] = useState(initialTab);
  const [filter, setFilter] = useState(initialFilter);
  const [gradeF, setGradeF] = useState("");
  const [boardF, setBoardF] = useState("");
  const [q, setQ] = useState("");
  const [reconFilter, setReconFilter] = useState("all");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);
  useEffect(() => {
    if (initialFilter) setFilter(initialFilter);
  }, [initialFilter]);

  const valid = allFees.filter((f) => !f.voided);
  const thisMonth = month || now.slice(0, 7);
  const thisYear = thisMonth.slice(0, 4);

  const byStudent = new Map();
  for (const f of valid) {
    if (!byStudent.has(f.student)) byStudent.set(f.student, []);
    byStudent.get(f.student).push(f);
  }

  const allCycleEntries = students.flatMap((s) =>
    bills(s, thisMonth, byStudent.get(s.id) || [], now, true),
  );
  const upcomingEntries = students.flatMap((s) =>
    upcomingBills(s, byStudent.get(s.id) || [], now, 14),
  );
  const overdueEntries = allCycleEntries.filter((x) => x.balance > 0 && x.dueDate < now);
  const dueTodayEntries = allCycleEntries.filter((x) => x.balance > 0 && x.dueDate === now);
  const monthEntries = allCycleEntries.filter((x) => x.dueDate.startsWith(thisMonth));

  const displayEntries = (
    filter === "overdue"
      ? overdueEntries
      : filter === "dueToday"
        ? dueTodayEntries
        : filter === "upcoming"
          ? upcomingEntries
          : filter === "paid"
            ? monthEntries.filter((x) => x.balance === 0)
            : filter === "partial"
              ? allCycleEntries.filter((x) => x.status === "Partially paid")
              : monthEntries
  )
    .filter((x) => {
      if (gradeF && x.s.grade !== gradeF) return false;
      if (boardF && x.s.board !== boardF) return false;
      if (!q.trim()) return true;
      return [x.s.name, x.s.id, x.s.phone, groupName(x.s)].join(" ").toLowerCase().includes(q.toLowerCase());
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

  const receipts = allFees
    .filter((f) => {
      if (!f.date.startsWith(thisMonth) && filter !== "allReceipts") return false;
      if (!q.trim()) return true;
      return [`REC-${String(f.seq).padStart(6, "0")}`, f.name, f.student, f.mode, f.note || ""]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase());
    })
    .sort((a, b) => b.date.localeCompare(a.date) || b.seq - a.seq);

  // Business & Finance Metrics (actual collected vs expected vs outstanding — no double counting)
  const incomeToday = valid.filter((f) => f.date === now).reduce((s, f) => s + Number(f.amount || 0), 0);
  const incomeMonth = valid.filter((f) => f.date.startsWith(thisMonth)).reduce((s, f) => s + Number(f.amount || 0), 0);
  const incomeYear = valid.filter((f) => f.date.startsWith(thisYear)).reduce((s, f) => s + Number(f.amount || 0), 0);
  const costsMonthList = expenses.filter((e) => e.date.startsWith(thisMonth));
  const costsMonth = costsMonthList.reduce((s, e) => s + Number(e.amount || 0), 0);
  const costsYear = expenses.filter((e) => e.date.startsWith(thisYear)).reduce((s, e) => s + Number(e.amount || 0), 0);
  const netMonth = incomeMonth - costsMonth;
  const expectedMonth = monthEntries.reduce((s, x) => s + Number(x.fee || 0), 0);
  const totalOutstanding = [...overdueEntries, ...dueTodayEntries].reduce((s, x) => s + x.balance, 0);

  const byMode = PAYMENT_MODES.map((m) => ({
    mode: m,
    in: valid.filter((f) => f.date.startsWith(thisMonth) && f.mode === m).reduce((s, f) => s + Number(f.amount || 0), 0),
    out: costsMonthList.filter((e) => e.mode === m).reduce((s, e) => s + Number(e.amount || 0), 0),
  }));

  // Expense category breakdown
  const catBreakdown = [...new Set([...EXPENSE_CATEGORIES, ...costsMonthList.map((e) => e.category)])]
    .map((cat) => ({
      cat,
      total: costsMonthList.filter((e) => e.category === cat).reduce((s, e) => s + Number(e.amount || 0), 0),
    }))
    .filter((x) => x.total > 0)
    .sort((a, b) => b.total - a.total);

  // Class-wise revenue
  const classRevMap = new Map();
  for (const f of valid.filter((x) => x.date.startsWith(thisMonth))) {
    const key = f.group || "Unassigned";
    classRevMap.set(key, (classRevMap.get(key) || 0) + Number(f.amount || 0));
  }
  const classRevenue = Array.from(classRevMap.entries()).sort((a, b) => b[1] - a[1]);

  // 6-month trend
  const trendMonths = months(thisMonth, 6);
  const series = trendMonths.map((m) => ({
    label: new Date(m + "-01T12:00Z").toLocaleString("en-IN", { month: "short" }),
    rev: valid.filter((f) => f.date.startsWith(m)).reduce((s, f) => s + Number(f.amount || 0), 0),
    exp: expenses.filter((e) => e.date.startsWith(m)).reduce((s, e) => s + Number(e.amount || 0), 0),
  }));
  const maxVal = Math.max(1000, ...series.flatMap((x) => [x.rev, x.exp]));
  const step = Math.ceil(maxVal / 4000) * 1000;

  // Reconciliation dataset
  const reconPayments = valid
    .filter((f) => f.date.startsWith(thisMonth))
    .filter((f) => {
      const st = f.reconciliation?.status || "Unreconciled";
      if (reconFilter === "all") return true;
      return st.toLowerCase() === reconFilter;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const confirmedTotal = valid
    .filter((f) => f.date.startsWith(thisMonth) && f.reconciliation?.status === "Confirmed")
    .reduce((s, f) => s + Number(f.amount || 0), 0);
  const unreconCount = valid.filter(
    (f) => f.date.startsWith(thisMonth) && (f.reconciliation?.status || "Unreconciled") === "Unreconciled",
  ).length;

  return (
    <>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="tabs" role="tablist" style={{ margin: 0, flex: 1 }}>
          {[
            ["collection", "Fee collection"],
            ["reconciliation", `Reconciliation (${unreconCount})`],
            ["finance", "Business & Finance"],
          ].map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={tab === k}
              className={tab === k ? "active" : ""}
              onClick={() => setTab(k)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="actions">
          <input
            aria-label="Reporting month"
            type="month"
            value={thisMonth}
            max="2100-12"
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
          {tab === "finance" ? (
            <button type="button" className="primary" onClick={() => show("Expense")}>
              <Plus /> Add expense
            </button>
          ) : (
            students.some((s) => !s.end) && (
              <button type="button" className="primary" onClick={() => show("Payment", students.find((s) => !s.end))}>
                <Plus /> Collect fee
              </button>
            )
          )}
        </div>
      </div>

      {tab === "collection" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card hero">
              <i><IndianRupee /></i>
              <div>
                <small>Collected ({thisMonth})</small>
                <strong>{money(incomeMonth)}</strong>
                <span className="sub">Today: {money(incomeToday)}</span>
              </div>
            </div>
            <div className="kpi-card clickable" onClick={() => setFilter("overdue")}>
              <i><AlertCircle /></i>
              <div>
                <small>Overdue</small>
                <strong>{money(overdueEntries.reduce((s, x) => s + x.balance, 0))}</strong>
                <span className="sub">{overdueEntries.length} cycle{overdueEntries.length === 1 ? "" : "s"}</span>
              </div>
            </div>
            <div className="kpi-card clickable" onClick={() => setFilter("upcoming")}>
              <i><Wallet /></i>
              <div>
                <small>Upcoming (14d)</small>
                <strong>{money(upcomingEntries.reduce((s, x) => s + x.balance, 0))}</strong>
                <span className="sub">{upcomingEntries.length} cycle{upcomingEntries.length === 1 ? "" : "s"}</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><TrendingUp /></i>
              <div>
                <small>Expected this month</small>
                <strong>{money(expectedMonth)}</strong>
                <span className="sub">Distinct from collected cash</span>
              </div>
            </div>
          </div>

          <section>
            <div className="pipeline-summary">
              {[
                ["month", `Due in ${thisMonth} (${monthEntries.length})`],
                ["overdue", `Overdue (${overdueEntries.length})`],
                ["dueToday", `Due today (${dueTodayEntries.length})`],
                ["upcoming", `Upcoming 14d (${upcomingEntries.length})`],
                ["partial", "Partially paid"],
                ["paid", "Paid"],
              ].map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`stage-chip ${filter === k ? "active" : ""}`}
                  onClick={() => setFilter(k)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="filter-bar">
              <input type="search" placeholder="Search student, ID, phone or receipt…" value={q} onChange={(e) => setQ(e.target.value)} />
              <select value={gradeF} onChange={(e) => setGradeF(e.target.value)}>
                <option value="">All classes</option>
                {grades.map((g) => <option key={g} value={g}>Class {g}</option>)}
              </select>
              <select value={boardF} onChange={(e) => setBoardF(e.target.value)}>
                <option value="">All boards</option>
                {boards.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>

            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Joining-date cycle</th>
                    <th>Due date</th>
                    <th>Paid / Disc</th>
                    <th>Balance</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {displayEntries.map((x) => (
                    <tr key={x.s.id + x.period}>
                      <td>{profile(x.s)}</td>
                      <td>{fmt(x.start)} – {fmt(x.end)}<small>Joined {fmt(x.s.join)}</small></td>
                      <td>{fmt(x.dueDate)}</td>
                      <td>{money(x.paid)}{x.discount > 0 && <small>+{money(x.discount)} disc</small>}</td>
                      <td><b>{money(x.balance)}</b></td>
                      <td>
                        <span className={`badge ${x.status === "Paid" ? "ok" : x.status === "Overdue" ? "bad" : x.status === "Partially paid" ? "warn" : "gold"}`}>
                          {x.status}
                        </span>
                      </td>
                      <td>
                        {x.balance > 0 ? (
                          <button type="button" className="primary" onClick={() => show("Payment", { ...x.s, cycleMonth: x.period })}>
                            Collect
                          </button>
                        ) : (
                          <span className="badge ok">Settled</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!displayEntries.length && <p className="empty">No fee cycles match this filter.</p>}
            </div>
          </section>

          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2>Receipts &amp; transactions ({receipts.length})</h2>
              <div className="actions">
                <button
                  type="button"
                  onClick={() => setFilter(filter === "allReceipts" ? "month" : "allReceipts")}
                >
                  {filter === "allReceipts" ? "This month only" : "Show all receipts"}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    exportCsv(`receipts-${thisMonth}`, [
                      ["Receipt", "Date", "Student ID", "Student", "Period", "Mode", "Amount", "Discount", "Status", "Reconciliation", "Note"],
                      ...receipts.map((f) => [
                        `REC-${String(f.seq).padStart(6, "0")}`, f.date, f.student, f.name, f.period, f.mode, f.amount, f.discount || 0, paymentStatus(f), f.reconciliation?.status || "Unreconciled", f.note || "",
                      ]),
                    ])
                  }
                >
                  <Download /> CSV
                </button>
              </div>
            </div>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    <th>Receipt</th>
                    <th>Student</th>
                    <th>Date</th>
                    <th>Mode</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {receipts.map((f) => {
                    const st = paymentStatus(f);
                    return (
                      <tr key={f.seq}>
                        <td>
                          <button type="button" className="link" onClick={() => show("Receipt", f)}>
                            REC-{String(f.seq).padStart(6, "0")}
                          </button>
                        </td>
                        <td>{f.name}<small>{f.group}</small></td>
                        <td>{fmt(f.date)}</td>
                        <td>{f.mode}</td>
                        <td><b>{money(f.amount)}</b>{f.discount > 0 && <small>Disc {money(f.discount)}</small>}</td>
                        <td>
                          <span className={`badge ${st === "Void" ? "bad" : st === "Partially paid" ? "warn" : st === "Advance" ? "gold" : "ok"}`}>
                            {st}
                          </span>
                        </td>
                        <td>
                          {!f.voided ? (
                            <div className="actions">
                              {recordActions("Payment", f)}
                              {isOwner && (
                                <button type="button" className="danger-link" onClick={() => show("Void", f)} title="Void & preserve audit trail">
                                  <Ban /> Void
                                </button>
                              )}
                            </div>
                          ) : (
                            <small>Reversed</small>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!receipts.length && <p className="empty">No receipts recorded for this period.</p>}
            </div>
          </section>
        </>
      )}

      {tab === "reconciliation" && (
        <section>
          <div className="hint" style={{ marginBottom: 14 }}>
            <b>Manual Reconciliation</b> — Confirm recorded collections against your physical cash box, UPI app, or bank statement. Automatic bank verification is not enabled.
          </div>

          <div className="kpi-grid compact">
            <div className="kpi-card">
              <i><IndianRupee /></i>
              <div><small>Recorded ({thisMonth})</small><strong>{money(incomeMonth)}</strong></div>
            </div>
            <div className="kpi-card">
              <i><CheckCircle2 /></i>
              <div><small>Confirmed</small><strong>{money(confirmedTotal)}</strong></div>
            </div>
            <div className="kpi-card">
              <i><AlertCircle /></i>
              <div><small>Unreconciled</small><strong>{money(Math.max(0, incomeMonth - confirmedTotal))}</strong><span className="sub">{unreconCount} payment(s)</span></div>
            </div>
          </div>

          <div className="pipeline-summary">
            {["all", "unreconciled", "confirmed", "disputed"].map((k) => (
              <button key={k} type="button" className={`stage-chip ${reconFilter === k ? "active" : ""}`} onClick={() => setReconFilter(k)}>
                {k[0].toUpperCase() + k.slice(1)}
              </button>
            ))}
          </div>

          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Student</th>
                  <th>Date &amp; Mode</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {reconPayments.map((f) => {
                  const st = f.reconciliation?.status || "Unreconciled";
                  return (
                    <tr key={f.seq}>
                      <td>REC-{String(f.seq).padStart(6, "0")}</td>
                      <td>{f.name}</td>
                      <td>{fmt(f.date)} · <b>{f.mode}</b></td>
                      <td><b>{money(f.amount)}</b></td>
                      <td>
                        <span className={`badge ${st === "Confirmed" ? "ok" : st === "Disputed" ? "bad" : "warn"}`}>{st}</span>
                      </td>
                      <td>{f.reconciliation?.ref || "—"}</td>
                      <td>
                        <div className="actions">
                          {st !== "Confirmed" && (
                            <button
                              type="button"
                              className="primary"
                              disabled={busy}
                              onClick={() => {
                                const ref = prompt("Reference / UTR / cash note (optional):") ?? "";
                                save({ kind: "Reconcile", target: f.seq, status: "Confirmed", ref, note: "" });
                              }}
                            >
                              Confirm
                            </button>
                          )}
                          {st !== "Disputed" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => {
                                const note = prompt("Reason for dispute / mismatch:");
                                if (note) save({ kind: "Reconcile", target: f.seq, status: "Disputed", ref: f.reconciliation?.ref || "", note });
                              }}
                            >
                              Flag
                            </button>
                          )}
                          {st !== "Unreconciled" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => save({ kind: "Reconcile", target: f.seq, status: "Unreconciled", ref: "", note: "Reset" })}
                            >
                              <RotateCcw />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!reconPayments.length && <p className="empty">No payments match this reconciliation filter.</p>}
          </div>
        </section>
      )}

      {tab === "finance" && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card hero">
              <i><IndianRupee /></i>
              <div>
                <small>Monthly revenue</small>
                <strong>{money(incomeMonth)}</strong>
                <span className="sub">Annual ({thisYear}): {money(incomeYear)}</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><ReceiptText /></i>
              <div>
                <small>Monthly expenses</small>
                <strong>{money(costsMonth)}</strong>
                <span className="sub">Annual ({thisYear}): {money(costsYear)}</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><TrendingUp /></i>
              <div>
                <small>Net operating income</small>
                <strong style={{ color: netMonth >= 0 ? "#a8f0d5" : "#ffc5d1" }}>{money(netMonth)}</strong>
                <span className="sub">Annual net: {money(incomeYear - costsYear)}</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><Wallet /></i>
              <div>
                <small>Outstanding fees</small>
                <strong>{money(totalOutstanding)}</strong>
                <span className="sub">Not counted as collected revenue</span>
              </div>
            </div>
          </div>

          <div className="grid">
            <section>
              <div className="row">
                <h2>Monthly Revenue vs Expenses</h2>
                <div className="chart-key">
                  <span className="k-rev">Revenue</span>
                  <span className="k-exp">Expenses</span>
                </div>
              </div>
              <div className="chart">
                {[4, 3, 2, 1, 0].map((k) => (
                  <div key={k}><small>₹{(k * step) / 1000}{k ? "k" : ""}</small><hr /></div>
                ))}
                <div className="dual-bars">
                  {series.map((s) => (
                    <div className="dual-col" key={s.label}>
                      <div className="dual-pair">
                        <div className="bar-rev" style={{ height: Math.min(100, (s.rev / (step * 4)) * 100) + "%" }} />
                        <div className="bar-exp" style={{ height: Math.min(100, (s.exp / (step * 4)) * 100) + "%" }} />
                      </div>
                      <small>{s.label}</small>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <section>
              <div className="row" style={{ marginBottom: 10 }}>
                <h2>By Payment Method</h2>
                <button
                  type="button"
                  onClick={() =>
                    exportCsv(`financial-statement-${thisMonth}`, [
                      ["Date", "Type", "Category/Student", "Mode", "In", "Out", "Reference"],
                      ...[...valid.filter((f) => f.date.startsWith(thisMonth)), ...costsMonthList]
                        .sort((a, b) => a.date.localeCompare(b.date))
                        .map((e) => [
                          e.date, e.kind, e.kind === "Payment" ? e.name : `${e.category}: ${e.note}`, e.mode,
                          e.kind === "Payment" ? e.amount : 0, e.kind === "Expense" ? e.amount : 0, e.seq,
                        ]),
                    ])
                  }
                >
                  <Download /> Export CSV
                </button>
              </div>
              <div className="scroll">
                <table>
                  <thead><tr><th>Method</th><th>In</th><th>Out</th><th>Net</th></tr></thead>
                  <tbody>
                    {byMode.map((m) => (
                      <tr key={m.mode}>
                        <td><b>{m.mode}</b></td>
                        <td>{money(m.in)}</td>
                        <td>{money(m.out)}</td>
                        <td><b>{money(m.in - m.out)}</b></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <small style={{ marginTop: 10 }}>Recorded totals reflect entered entries, not verified live bank balances.</small>
            </section>
          </div>

          <div className="two-col">
            <section>
              <h2>Expense Breakdown ({thisMonth})</h2>
              <div className="card-list" style={{ marginTop: 12 }}>
                {catBreakdown.map((c) => {
                  const pct = costsMonth ? Math.round((c.total * 100) / costsMonth) : 0;
                  return (
                    <div key={c.cat}>
                      <div className="row" style={{ marginBottom: 4 }}>
                        <small style={{ color: "#fff" }}>{c.cat}</small>
                        <b>{money(c.total)} ({pct}%)</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill warn" style={{ width: pct + "%" }} />
                      </div>
                    </div>
                  );
                })}
                {!catBreakdown.length && <p className="empty">No expenses recorded in {thisMonth}.</p>}
              </div>
            </section>

            <section>
              <h2>Class-wise Revenue ({thisMonth})</h2>
              <div className="card-list" style={{ marginTop: 12 }}>
                {classRevenue.map(([grp, total]) => {
                  const pct = incomeMonth ? Math.round((total * 100) / incomeMonth) : 0;
                  return (
                    <div key={grp}>
                      <div className="row" style={{ marginBottom: 4 }}>
                        <small style={{ color: "#fff" }}>{grp}</small>
                        <b>{money(total)} ({pct}%)</b>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill ok" style={{ width: pct + "%" }} />
                      </div>
                    </div>
                  );
                })}
                {!classRevenue.length && <p className="empty">No fee revenue recorded in {thisMonth}.</p>}
              </div>
            </section>
          </div>

          <section>
            <div className="row">
              <h2>Expense ledger ({costsMonthList.length})</h2>
              <button type="button" className="primary" onClick={() => show("Expense")}>
                <Plus /> Record expense
              </button>
            </div>
            <div className="scroll">
              <table>
                <thead><tr><th>Date</th><th>Category</th><th>Details</th><th>Mode</th><th>Amount</th><th></th></tr></thead>
                <tbody>
                  {costsMonthList
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((e) => (
                      <tr key={e.seq}>
                        <td>{fmt(e.date)}</td>
                        <td><span className="badge warn">{e.category}</span></td>
                        <td className="wrap">{e.note}</td>
                        <td>{e.mode}</td>
                        <td><b>{money(e.amount)}</b></td>
                        <td>
                          <div className="actions">
                            {recordActions("Expense", e)}
                            {isOwner && (
                              <button type="button" className="danger-link" onClick={() => show("Void", e)}>
                                <Ban />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
              {!costsMonthList.length && <p className="empty">No expenses recorded in {thisMonth}.</p>}
            </div>
          </section>
        </>
      )}
    </>
  );
}
