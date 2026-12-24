"use client";
import {
  Users,
  CalendarCheck,
  IndianRupee,
  Clock,
  TrendingUp,
  Wallet,
  ReceiptText,
  GraduationCap,
  BookOpen,
  UserPlus,
  ChevronRight,
  ClipboardCheck,
  Plus,
  FileBarChart,
  CheckCircle2,
  AlertTriangle,
  History,
} from "lucide-react";
import { money, fmt, fmtDateTime, months } from "../data";
import { bills, upcomingBills, results } from "../cycles";

export default function LakshyaPulse({
  students,
  batches,
  sessions,
  validFees,
  expenses,
  tests,
  syllabus,
  enquiries,
  holidays,
  history,
  isOwner,
  now,
  onNavigate,
  onQuickAction,
  onOpenStudent,
}) {
  const thisMonth = now.slice(0, 7);
  const active = students.filter((s) => !s.end);
  const n = active.length;
  const todaySession = sessions[now];
  const todayHoliday = holidays.find((h) => h.date === now);

  const present = active.filter((s) => todaySession?.marks?.[s.id] === "P").length;
  const absent = active.filter((s) => todaySession?.marks?.[s.id] === "A").length;
  const unmarked = Math.max(0, n - present - absent);
  const attRate = present + absent ? Math.round((present * 100) / (present + absent)) + "%" : "—";

  // Fees (real data only — zero hardcoded figures)
  const collectedToday = validFees
    .filter((f) => f.date === now)
    .reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const collectedMonth = validFees
    .filter((f) => f.date.startsWith(thisMonth))
    .reduce((sum, f) => sum + Number(f.amount || 0), 0);
  const expensesMonth = expenses
    .filter((e) => e.date.startsWith(thisMonth))
    .reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netOperatingIncome = collectedMonth - expensesMonth;

  const byStudent = new Map();
  for (const f of validFees) {
    if (!byStudent.has(f.student)) byStudent.set(f.student, []);
    byStudent.get(f.student).push(f);
  }

  const allDueEntries = students.flatMap((s) =>
    bills(s, thisMonth, byStudent.get(s.id) || [], now, false),
  );
  const overdueEntries = allDueEntries.filter((x) => x.balance > 0 && x.dueDate < now);
  const dueTodayEntries = allDueEntries.filter((x) => x.balance > 0 && x.dueDate === now);
  const upcomingEntries = students.flatMap((s) =>
    upcomingBills(s, byStudent.get(s.id) || [], now, 14),
  );
  const outstandingTotal = [...overdueEntries, ...dueTodayEntries].reduce((s, x) => s + x.balance, 0);
  const overdueStudentsCount = new Set(overdueEntries.map((x) => x.s.id)).size;
  const upcomingStudentsCount = new Set(upcomingEntries.map((x) => x.s.id)).size;

  // Batches pending attendance today
  const pendingBatches = todayHoliday
    ? []
    : batches.filter((b) => {
        const list = active.filter((s) => s.batch === b.name && (!s.join || s.join <= now));
        return list.length > 0 && list.some((s) => !["P", "A"].includes(todaySession?.marks?.[s.id]));
      });

  // Academics & Syllabus
  const pendingMarksTests = tests.filter((t) => results(t.scores, t.max).pending);
  const upcomingExams = tests.filter((t) => t.date >= now);
  const revisionDue = syllabus.filter((ch) => ch.status === "Revision pending");
  const syllabusDone = syllabus.filter((ch) =>
    ["Completed", "Revised", "Test completed"].includes(ch.status),
  ).length;
  const syllabusPct = syllabus.length ? Math.round((syllabusDone * 100) / syllabus.length) : 0;

  // Admissions
  const openEnquiries = enquiries.filter(
    (e) => !["Admission confirmed", "Not interested"].includes(e.stage),
  );
  const followUpDue = openEnquiries.filter((e) => e.followUpDate && e.followUpDate <= now);
  const recentAdmissions = students
    .filter((s) => s.join && s.join >= new Date(Date.parse(now + "T00:00Z") - 30 * 86400000).toISOString().slice(0, 10))
    .sort((a, b) => (b.join || "").localeCompare(a.join || ""))
    .slice(0, 4);

  // Actionable intelligence cards (strictly from real records)
  const actions = [];
  if (pendingBatches.length > 0) {
    actions.push({
      tone: "urgent",
      icon: CalendarCheck,
      title: `Attendance pending for ${pendingBatches.length} batch${pendingBatches.length > 1 ? "es" : ""}`,
      detail: pendingBatches.map((b) => b.name).slice(0, 2).join(", ") + (pendingBatches.length > 2 ? ` +${pendingBatches.length - 2}` : ""),
      onClick: () => onNavigate("Attendance", { batch: pendingBatches[0].name }),
    });
  }
  if (overdueStudentsCount > 0) {
    actions.push({
      tone: "urgent",
      icon: IndianRupee,
      title: `${overdueStudentsCount} student${overdueStudentsCount > 1 ? "s have" : " has"} overdue fees`,
      detail: `${money(overdueEntries.reduce((a, b) => a + b.balance, 0))} overdue across ${overdueEntries.length} cycle${overdueEntries.length > 1 ? "s" : ""}`,
      onClick: () => onNavigate("Fees & Finance", { tab: "collection", filter: "overdue" }),
    });
  }
  if (upcomingStudentsCount > 0) {
    actions.push({
      tone: "warn",
      icon: Clock,
      title: `${upcomingStudentsCount} student${upcomingStudentsCount > 1 ? "s have" : " has"} upcoming dues`,
      detail: `Due in next 14 days (${money(upcomingEntries.reduce((a, b) => a + b.balance, 0))})`,
      onClick: () => onNavigate("Fees & Finance", { tab: "collection", filter: "upcoming" }),
    });
  }
  if (pendingMarksTests.length > 0) {
    actions.push({
      tone: "warn",
      icon: GraduationCap,
      title: `${pendingMarksTests.length} test${pendingMarksTests.length > 1 ? "s need" : " needs"} marks entry`,
      detail: pendingMarksTests[0].name,
      onClick: () => onNavigate("Academics", { tab: "tests" }),
    });
  }
  if (revisionDue.length > 0) {
    actions.push({
      tone: "warn",
      icon: BookOpen,
      title: `${revisionDue.length} syllabus chapter${revisionDue.length > 1 ? "s" : ""} pending revision`,
      detail: revisionDue[0].chapter,
      onClick: () => onNavigate("Academics", { tab: "syllabus" }),
    });
  }
  if (followUpDue.length > 0) {
    actions.push({
      tone: "info",
      icon: UserPlus,
      title: `${followUpDue.length} admission follow-up${followUpDue.length > 1 ? "s" : ""} due`,
      detail: followUpDue.slice(0, 2).map((e) => e.name).join(", "),
      onClick: () => onNavigate("Admissions", { stage: "Follow-up pending" }),
    });
  }

  // 6-month revenue vs expenses trend
  const trendMonths = months(thisMonth, 6);
  const series = trendMonths.map((m) => ({
    m,
    label: new Date(m + "-01T12:00Z").toLocaleString("en-IN", { month: "short" }),
    rev: validFees.filter((f) => f.date.startsWith(m)).reduce((s, f) => s + Number(f.amount || 0), 0),
    exp: expenses.filter((e) => e.date.startsWith(m)).reduce((s, e) => s + Number(e.amount || 0), 0),
  }));
  const maxVal = Math.max(1000, ...series.flatMap((x) => [x.rev, x.exp]));
  const step = Math.ceil(maxVal / 4000) * 1000;

  const recentActivity = isOwner
    ? history
        .map((e, i) => ({ ...e, seq: i + 1 }))
        .filter((e) => e && e.kind !== "Hidden")
        .slice(-5)
        .reverse()
    : [];

  return (
    <>
      {/* Quick Actions Strip */}
      <div className="quick-strip" role="region" aria-label="Quick actions">
        <button type="button" className="quick-btn" onClick={() => onNavigate("Attendance")}>
          <ClipboardCheck /> Mark attendance
        </button>
        <button type="button" className="quick-btn" onClick={() => onQuickAction("Payment")}>
          <IndianRupee /> Collect fee
        </button>
        <button type="button" className="quick-btn" onClick={() => onQuickAction("Student")}>
          <Plus /> Add student
        </button>
        <button type="button" className="quick-btn" onClick={() => onQuickAction("Expense")}>
          <ReceiptText /> Record expense
        </button>
        <button type="button" className="quick-btn" onClick={() => onQuickAction("Exam")}>
          <GraduationCap /> Create test
        </button>
        <button type="button" className="quick-btn" onClick={() => onNavigate("Academics", { tab: "tests" })}>
          <BookOpen /> Enter marks
        </button>
        <button type="button" className="quick-btn" onClick={() => onNavigate("More", { tab: "reports" })}>
          <FileBarChart /> Generate reports
        </button>
        <button type="button" className="quick-btn" onClick={() => onQuickAction("Enquiry")}>
          <UserPlus /> Add enquiry
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="kpi-grid">
        <div className="kpi-card hero clickable" onClick={() => onNavigate("Students")}>
          <i><Users /></i>
          <div>
            <small>Active students</small>
            <strong>{n}</strong>
            <span className="sub">{batches.length} batches · {recentAdmissions.length} joined (30d)</span>
          </div>
        </div>
        <div className="kpi-card clickable" onClick={() => onNavigate("Attendance")}>
          <i><CalendarCheck /></i>
          <div>
            <small>Today’s attendance</small>
            <strong>{todayHoliday ? "Holiday" : attRate}</strong>
            <span className="sub">{todayHoliday ? todayHoliday.name : `${present}P · ${absent}A · ${unmarked} unmarked`}</span>
          </div>
        </div>
        <div className="kpi-card clickable" onClick={() => onNavigate("Fees & Finance", { tab: "finance" })}>
          <i><IndianRupee /></i>
          <div>
            <small>Collected this month</small>
            <strong>{money(collectedMonth)}</strong>
            <span className="sub">Today: {money(collectedToday)}</span>
          </div>
        </div>
        <div className="kpi-card clickable" onClick={() => onNavigate("Fees & Finance", { tab: "collection", filter: "overdue" })}>
          <i><Clock /></i>
          <div>
            <small>Outstanding fees</small>
            <strong>{money(outstandingTotal)}</strong>
            <span className="sub">{overdueEntries.length} overdue · {upcomingEntries.length} upcoming</span>
          </div>
        </div>
      </div>

      {/* Secondary Financial & Operational Strip */}
      <div className="kpi-grid compact">
        <div className="kpi-card clickable" onClick={() => onNavigate("Fees & Finance", { tab: "finance" })}>
          <i><Wallet /></i>
          <div>
            <small>Monthly expenses</small>
            <strong>{money(expensesMonth)}</strong>
            <span className="sub">Net operating: {money(netOperatingIncome)}</span>
          </div>
        </div>
        <div className="kpi-card clickable" onClick={() => onNavigate("Academics", { tab: "syllabus" })}>
          <i><TrendingUp /></i>
          <div>
            <small>Syllabus progress</small>
            <strong>{syllabus.length ? syllabusPct + "%" : "—"}</strong>
            <span className="sub">{syllabusDone}/{syllabus.length} chapters · {upcomingExams.length} upcoming exams</span>
          </div>
        </div>
        <div className="kpi-card clickable" onClick={() => onNavigate("Admissions")}>
          <i><UserPlus /></i>
          <div>
            <small>Open enquiries</small>
            <strong>{openEnquiries.length}</strong>
            <span className="sub">{followUpDue.length} follow-up{followUpDue.length === 1 ? "" : "s"} due now</span>
          </div>
        </div>
      </div>

      {/* Actionable Intelligence */}
      <section>
        <div className="row" style={{ marginBottom: 12 }}>
          <h2>Needs your attention</h2>
          <span className={actions.length ? "badge warn" : "badge ok"}>
            {actions.length ? `${actions.length} actionable` : "All caught up"}
          </span>
        </div>
        {actions.length > 0 ? (
          <div className="action-grid">
            {actions.map((a, idx) => {
              const Icon = a.icon;
              return (
                <button key={idx} type="button" className={`action-card ${a.tone}`} onClick={a.onClick}>
                  <i className="i0" style={{ width: 38, height: 38, borderRadius: 11 }}>
                    <Icon />
                  </i>
                  <span className="ac-body">
                    <b>{a.title}</b>
                    <small>{a.detail}</small>
                  </span>
                  <ChevronRight className="chev" />
                </button>
              );
            })}
          </div>
        ) : (
          <div className="hint" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <CheckCircle2 style={{ color: "#a8f0d5" }} />
            <span>No urgent pending tasks right now — everything is up to date!</span>
          </div>
        )}
      </section>

      {/* Revenue vs Expense Trend & Attendance Ring */}
      <div className="grid">
        <section>
          <div className="row">
            <h2>Revenue vs Expenses</h2>
            <div className="chart-key">
              <span className="k-rev">Collected</span>
              <span className="k-exp">Expenses</span>
            </div>
          </div>
          <div className="chart">
            {[4, 3, 2, 1, 0].map((k) => (
              <div key={k}>
                <small>₹{(k * step) / 1000}{k ? "k" : ""}</small>
                <hr />
              </div>
            ))}
            <div className="dual-bars">
              {series.map((s) => (
                <div className="dual-col" key={s.m} title={`${s.label}: Collected ${money(s.rev)} · Expenses ${money(s.exp)}`}>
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
          <div className="row">
            <h2>Today’s attendance</h2>
            <button type="button" className="link" onClick={() => onNavigate("Attendance")}>Open register</button>
          </div>
          <div
            className="ring"
            style={{
              "--ring":
                "conic-gradient(#a8f0d5 " +
                (100 * present) / (n || 1) +
                "%,#e3829e 0 " +
                (100 * (present + absent)) / (n || 1) +
                "%,#ffffff2e 0)",
            }}
          >
            <div>
              <strong>{todayHoliday ? "OFF" : `${present}/${n}`}</strong>
              <small>{todayHoliday ? "Holiday" : "Present"}</small>
            </div>
          </div>
          <div className="legend">
            <span>Present <b>{present}</b></span>
            <span>Absent <b>{absent}</b></span>
            <span>Unmarked <b>{unmarked}</b></span>
          </div>
        </section>
      </div>

      {/* Today's Batches */}
      <section>
        <div className="row">
          <h2>Today’s scheduled batches</h2>
          <button type="button" className="link" onClick={() => onNavigate("More", { tab: "batches" })}>Manage batches</button>
        </div>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Batch</th>
                <th>Time</th>
                <th>Students</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {batches.map((b) => {
                const list = active.filter((s) => s.batch === b.name && (!s.join || s.join <= now));
                const done = list.length > 0 && list.every((s) => ["P", "A"].includes(todaySession?.marks?.[s.id]));
                const bP = list.filter((s) => todaySession?.marks?.[s.id] === "P").length;
                return (
                  <tr key={b.name}>
                    <td><b>{b.name}</b><small>{b.subject}</small></td>
                    <td>{b.time}</td>
                    <td>{list.length}</td>
                    <td>
                      {todayHoliday ? (
                        <span className="badge gold">Holiday</span>
                      ) : done ? (
                        <span className="badge ok">Done · {bP}/{list.length}P</span>
                      ) : (
                        <span className="badge warn">Pending</span>
                      )}
                    </td>
                    <td>
                      <button type="button" className="link" onClick={() => onNavigate("Attendance", { batch: b.name })}>
                        {done ? "View" : "Mark"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!batches.length && <p className="empty">No batches created yet.</p>}
        </div>
      </section>

      {/* Recent Admissions & Activity */}
      <div className="two-col">
        <section>
          <div className="row" style={{ marginBottom: 10 }}>
            <h2>Recent admissions</h2>
            <button type="button" className="link" onClick={() => onNavigate("Students")}>All students</button>
          </div>
          {recentAdmissions.length ? (
            <div className="card-list">
              {recentAdmissions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className="search-hit"
                  style={{ width: "100%", textAlign: "left" }}
                  onClick={() => onOpenStudent(s)}
                >
                  <div>
                    <b>{s.name}</b>
                    <small>{s.id} · Class {s.grade} {s.board} · Joined {fmt(s.join)}</small>
                  </div>
                  <ChevronRight style={{ width: 16, height: 16, color: "#f0cf8e" }} />
                </button>
              ))}
            </div>
          ) : (
            <p className="empty">No new admissions in the past 30 days.</p>
          )}
        </section>

        {isOwner ? (
          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2><History style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Recent activity</h2>
              <button type="button" className="link" onClick={() => onNavigate("More", { tab: "activity" })}>Full log</button>
            </div>
            {recentActivity.length ? (
              <div className="card-list">
                {recentActivity.map((e) => (
                  <div className="search-hit" key={e.seq}>
                    <div>
                      <b>{e.recordAction || e.kind}</b>
                      <small>{[e.name || e.note || e.date, e.recordedBy].filter(Boolean).join(" · ")}</small>
                    </div>
                    <small>{fmtDateTime(e.stamp)}</small>
                  </div>
                ))}
              </div>
            ) : (
              <p className="empty">No administrative activity yet.</p>
            )}
          </section>
        ) : (
          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2>Pending enquiries</h2>
              <button type="button" className="link" onClick={() => onNavigate("Admissions")}>Pipeline</button>
            </div>
            {openEnquiries.slice(0, 4).map((e) => (
              <div className="line" key={e.id}>
                <div><b>{e.name}</b><small>Class {e.grade} {e.board} · {e.stage}</small></div>
                <span className="badge warn">{e.followUpDate ? fmt(e.followUpDate) : "No date"}</span>
              </div>
            ))}
            {!openEnquiries.length && <p className="empty">No open enquiries.</p>}
          </section>
        )}
      </div>

      {students.some((s) => s.reference && !s.reviewed) && (
        <section className="row" style={{ marginTop: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <AlertTriangle style={{ color: "#ffdf9a" }} />
            <div>
              <b>{students.filter((s) => s.reference && !s.reviewed).length} imported profiles need review</b>
              <small>Confirm joining dates and opening balances before relying on due totals.</small>
            </div>
          </div>
          <button type="button" className="primary" onClick={() => onNavigate("Students")}>Review roster</button>
        </section>
      )}
    </>
  );
}
