"use client";
import { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  MessageCircle,
  Download,
  CalendarCheck,
  IndianRupee,
  FileText,
  TrendingUp,
  TrendingDown,
  Phone,
  School,
} from "lucide-react";
import { money, fmt, nextPrefixedId } from "../data";
import { groupName, bills, cycle, results } from "../cycles";
import { advanceCredit, paidThrough, paymentStatus } from "../payment-plan";
import { getLog } from "../monthly";

export default function Student360({
  student,
  allFees,
  sessions,
  tests,
  holidays,
  excludeHolidays,
  studentNotes,
  commLogs,
  isOwner,
  now,
  show,
  recordActions,
  save,
  busy,
  exportCsv,
}) {
  const [tab, setTab] = useState("overview");
  const [attMonth, setAttMonth] = useState(now.slice(0, 7));
  const [noteText, setNoteText] = useState("");
  const [noteCat, setNoteCat] = useState("Note");
  const [docTitle, setDocTitle] = useState("");

  const studentFees = allFees.filter((f) => f.student === student.id).sort((a, b) => (b.date || "").localeCompare(a.date || "") || b.seq - a.seq);
  const validFees = studentFees.filter((f) => !f.voided);
  const totalPaid = validFees.reduce((n, f) => n + Number(f.amount || 0), 0);
  const totalDiscount = validFees.reduce((n, f) => n + Number(f.discount || 0), 0);
  const studentBills = bills(student, now.slice(0, 7), validFees, now, false);
  const outstanding = studentBills.filter((b) => b.dueDate <= now).reduce((n, b) => n + b.balance, 0);
  const advance = advanceCredit(student, validFees, now);
  const paidTill = paidThrough(student, validFees);

  // Attendance
  const attLog = getLog(sessions, student, attMonth, holidays, excludeHolidays);
  const attRate = attLog.count ? Math.round((attLog.present * 100) / attLog.count) + "%" : "—";
  const allMarked = Object.values(sessions)
    .filter((e) => e.marks?.[student.id] === "P" || e.marks?.[student.id] === "A")
    .sort((a, b) => b.date.localeCompare(a.date));
  const recentAbsences = allMarked.filter((e) => e.marks[student.id] === "A").slice(0, 6);
  const overallP = allMarked.filter((e) => e.marks[student.id] === "P").length;
  const overallRate = allMarked.length ? Math.round((overallP * 100) / allMarked.length) + "%" : "—";

  // Academics
  const studentTests = tests
    .filter((t) => student.id in (t.scores || {}))
    .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const gradedTests = studentTests.filter((t) => {
    const sc = t.scores[student.id];
    return sc !== "" && sc !== null && sc !== undefined && sc !== "A" && Number.isFinite(Number(sc)) && Number(t.max) > 0;
  });
  const avgScore = gradedTests.length
    ? Math.round(gradedTests.reduce((n, t) => n + (Number(t.scores[student.id]) * 100) / Number(t.max), 0) / gradedTests.length)
    : null;

  // Subject-wise performance
  const subjMap = new Map();
  for (const t of gradedTests) {
    const subj = String(t.name || "Other").split(" · ")[0];
    const pct = (Number(t.scores[student.id]) * 100) / Number(t.max);
    if (!subjMap.has(subj)) subjMap.set(subj, []);
    subjMap.get(subj).push(pct);
  }
  const subjects = Array.from(subjMap.entries())
    .map(([subject, arr]) => ({
      subject,
      avg: Math.round(arr.reduce((a, b) => a + b, 0) / arr.length),
      count: arr.length,
    }))
    .sort((a, b) => b.avg - a.avg);
  const strengths = subjects.filter((s) => s.avg >= 75);
  const weaknesses = subjects.filter((s) => s.avg < 60);

  const notes = studentNotes.filter((n) => n.studentId === student.id);
  const comms = commLogs.filter((c) => c.studentId === student.id);

  const digits = String(student.phone || "").replace(/\D/g, "");
  const wa = /^[6-9]\d{9}$/.test(digits) ? "91" + digits : /^91[6-9]\d{9}$/.test(digits) ? digits : "";
  const initials = student.name.split(" ").map((x) => x[0]).join("").slice(0, 2).toUpperCase();

  // Calendar alignment for visual attendance tab
  const [y, m] = attMonth.split("-").map(Number);
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();

  async function addNote(e) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await save({
      kind: "StudentNote",
      id: nextPrefixedId("NT", studentNotes),
      studentId: student.id,
      category: noteCat,
      docTitle: noteCat === "Document" ? docTitle.trim() : "",
      note: noteText.trim(),
      date: now,
    });
    setNoteText("");
    setDocTitle("");
  }

  return (
    <div className="s360">
      <img className="printLogo" src="/brand/lockup-dark.png" alt="Lakshya" />

      {/* Hero Profile Strip */}
      <div className="s360-hero">
        {student.photo ? (
          <img className="s360-avatar" src={student.photo} alt={student.name} />
        ) : (
          <div className="s360-avatar">{initials}</div>
        )}
        <div className="s360-meta">
          <h2>{student.name}</h2>
          <small>
            {student.id} · {groupName(student)} · {student.batch || "No batch"}
          </small>
          <div className="actions" style={{ marginTop: 8 }}>
            <span className={student.end ? "badge muted" : "badge ok"}>
              {student.status || (student.end ? "Inactive" : "Active")}
            </span>
            {student.academicYear && <span className="badge gold">{student.academicYear}</span>}
            {outstanding > 0 && <span className="badge bad">Due {money(outstanding)}</span>}
            {advance > 0 && <span className="badge ok">Advance {money(advance)}</span>}
          </div>
        </div>
        <div className="actions nop">
          {!student.end && (
            <button type="button" className="primary" onClick={() => show("Payment", student)}>
              <IndianRupee /> Collect fee
            </button>
          )}
          <button type="button" onClick={() => show("Student", student)}>
            <Pencil /> Edit
          </button>
          {wa && (
            <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer">
              <MessageCircle /> WhatsApp
            </a>
          )}
          {isOwner && (
            <button type="button" className="danger-link" onClick={() => show("Delete student", student)}>
              <Trash2 />
            </button>
          )}
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="s360-stats">
        <div className="mini-stat">
          <small>Total paid</small>
          <strong>{money(totalPaid)}</strong>
        </div>
        <div className="mini-stat">
          <small>Outstanding</small>
          <strong style={{ color: outstanding > 0 ? "#ffc5d1" : "#a8f0d5" }}>{money(outstanding)}</strong>
        </div>
        <div className="mini-stat">
          <small>Attendance ({attMonth.slice(5)})</small>
          <strong>{attRate}</strong>
        </div>
        <div className="mini-stat">
          <small>Test average</small>
          <strong>{avgScore !== null ? avgScore + "%" : "—"}</strong>
        </div>
      </div>

      {/* Section Tabs */}
      <div className="tabs nop" role="tablist">
        {[
          ["overview", "Overview"],
          ["finance", `Finance (${studentFees.length})`],
          ["attendance", "Attendance"],
          ["academics", `Academics (${studentTests.length})`],
          ["notes", `Notes & Comms (${notes.length + comms.length})`],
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

      {tab === "overview" && (
        <>
          <div className="info-grid">
            <div><small>Student ID</small><b>{student.id}</b></div>
            <div><small>Class &amp; Board</small><b>{groupName(student)}</b></div>
            <div><small>Assigned Batch</small><b>{student.batch || "Unassigned"}</b></div>
            <div><small>School</small><b>{student.school || "Not recorded"}</b></div>
            <div><small>Joining Date</small><b>{student.join ? fmt(student.join) : "Not recorded"}</b></div>
            <div><small>Leaving Date</small><b>{student.end ? fmt(student.end) : "Active"}</b></div>
            <div><small>Parent / Guardian</small><b>{student.parent || "Not recorded"}</b></div>
            <div>
              <small>Contact Number</small>
              <b>{student.phone ? <><Phone style={{ width: 13, height: 13, verticalAlign: -2, marginRight: 4 }} />{student.phone}</> : "—"}</b>
            </div>
            <div><small>Agreed Tuition Fee</small><b>{money(student.fee)} / month</b></div>
            <div><small>Paid Through</small><b>{paidTill ? fmt(paidTill) : "No fully paid cycle"}</b></div>
            <div><small>WhatsApp Consent</small><b>{student.optIn ? "Opted in" : "Manual only"}</b></div>
            <div><small>Address / Location</small><b>{student.address || "—"}</b></div>
          </div>

          <div className="actions nop">
            <button type="button" onClick={() => show("Attendance image", { student, period: now.slice(0, 7) })}>
              <CalendarCheck /> Monthly attendance report
            </button>
            <button
              type="button"
              onClick={() =>
                exportCsv(`statement-${student.id}`, [
                  ["Receipt", "Date", "Period", "Mode", "Amount", "Discount", "Status", "Note"],
                  ...studentFees.map((f) => [
                    `REC-${String(f.seq).padStart(6, "0")}`,
                    f.date,
                    f.info?.start && f.info?.end ? `${f.info.start} to ${f.info.end}` : f.period,
                    f.mode,
                    f.amount,
                    f.discount || 0,
                    paymentStatus(f),
                    f.note || "",
                  ]),
                ])
              }
            >
              <Download /> Financial statement CSV
            </button>
          </div>
        </>
      )}

      {tab === "finance" && (
        <>
          <div className="info-grid">
            <div><small>Monthly Fee</small><b>{money(student.fee)}</b></div>
            <div><small>Cycle Anchor</small><b>{student.join ? `Day ${student.join.slice(-2)} of each month` : "—"}</b></div>
            <div><small>Total Discounts</small><b>{money(totalDiscount)}</b></div>
            <div><small>Advance Credit</small><b>{money(advance)}</b></div>
          </div>
          <div className="row" style={{ marginBottom: 8 }}>
            <h3>Payment history &amp; receipts</h3>
            {!student.end && (
              <button type="button" className="primary" onClick={() => show("Payment", student)}>
                <Plus /> Record payment
              </button>
            )}
          </div>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Receipt</th>
                  <th>Period</th>
                  <th>Mode</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {studentFees.map((f) => {
                  const st = paymentStatus(f);
                  return (
                    <tr key={f.seq}>
                      <td>
                        <button type="button" className="link" onClick={() => show("Receipt", f)}>
                          REC-{String(f.seq).padStart(6, "0")}
                        </button>
                        <small>{fmt(f.date)}</small>
                      </td>
                      <td>
                        {f.info?.start && f.info?.end
                          ? `${fmt(f.info.start)} – ${fmt(f.info.end)}`
                          : fmt(cycle(student, f.period).start)}
                        {f.discount > 0 && <small>Discount: {money(f.discount)}</small>}
                      </td>
                      <td>{f.mode}<small>{f.reconciliation?.status || "Unreconciled"}</small></td>
                      <td><b>{money(f.amount)}</b></td>
                      <td>
                        <span className={`badge ${st === "Void" ? "bad" : st === "Partially paid" ? "warn" : st === "Advance" ? "gold" : "ok"}`}>
                          {st}
                        </span>
                      </td>
                      <td>{!f.voided && recordActions("Payment", f)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!studentFees.length && <p className="empty">No payments recorded yet.</p>}
          </div>
        </>
      )}

      {tab === "attendance" && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            <input type="month" value={attMonth} onChange={(e) => e.target.value && setAttMonth(e.target.value)} />
            <div className="actions">
              <button
                type="button"
                className="primary"
                onClick={() => show("Attendance image", { student, period: attMonth })}
              >
                <FileText /> PNG / PDF Report
              </button>
            </div>
          </div>

          <div className="info-grid">
            <div><small>Month Attendance</small><b>{attRate} ({attLog.present}/{attLog.count} marked)</b></div>
            <div><small>Overall All-Time</small><b>{overallRate} ({overallP}/{allMarked.length} days)</b></div>
            <div><small>Absent (this month)</small><b>{attLog.absent} {attLog.absent === 1 ? "day" : "days"}</b></div>
            <div><small>Holidays / Unmarked</small><b>{attLog.holidays} holiday · {attLog.unmarked} unmarked</b></div>
          </div>

          <div className="cal-head">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((d) => <span key={d}>{d}</span>)}
          </div>
          <div className="cal-grid">
            {Array.from({ length: firstWeekday }).map((_, i) => <div key={"b" + i} className="cal-cell blank" />)}
            {attLog.calendarDays.map((d) => (
              <div key={d.date} className={`cal-cell ${d.status}`} title={d.holiday || d.status}>
                {Number(d.date.slice(-2))}
              </div>
            ))}
          </div>
          <div className="cal-legend">
            <span><i style={{ background: "#2c7a6299" }} /> Present</span>
            <span><i style={{ background: "#9d325299" }} /> Absent</span>
            <span><i style={{ background: "#9b733499" }} /> Holiday</span>
            <span><i style={{ background: "#ffffff1c" }} /> Unmarked</span>
            <span><i style={{ border: "1px dashed #8c8276" }} /> Not enrolled</span>
          </div>

          <h3>Recent absences</h3>
          {recentAbsences.length ? (
            <div className="card-list">
              {recentAbsences.map((e) => (
                <div className="line" key={e.date}>
                  <b>{fmt(e.date)}</b>
                  {recordActions("Attendance", e, student.id)}
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No absences recorded.</p>
          )}
        </>
      )}

      {tab === "academics" && (
        <>
          {subjects.length > 0 && (
            <div className="two-col" style={{ marginBottom: 14 }}>
              <div className="item-card">
                <b style={{ display: "flex", alignItems: "center", gap: 6, color: "#a8f0d5" }}>
                  <TrendingUp style={{ width: 16, height: 16 }} /> Strengths (&ge;75%)
                </b>
                {strengths.length ? strengths.map((s) => (
                  <small key={s.subject}>{s.subject}: <b>{s.avg}%</b> ({s.count} tests)</small>
                )) : <small>More high-scoring assessments needed.</small>}
              </div>
              <div className="item-card">
                <b style={{ display: "flex", alignItems: "center", gap: 6, color: "#ffc5d1" }}>
                  <TrendingDown style={{ width: 16, height: 16 }} /> Needs focus (&lt;60%)
                </b>
                {weaknesses.length ? weaknesses.map((s) => (
                  <small key={s.subject}>{s.subject}: <b>{s.avg}%</b> ({s.count} tests)</small>
                )) : <small>No subjects below 60% in recorded tests.</small>}
              </div>
            </div>
          )}

          <h3>Test history</h3>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Test</th>
                  <th>Date</th>
                  <th>Score</th>
                  <th>Class Avg</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {studentTests.map((t) => {
                  const sc = t.scores[student.id];
                  const graded = sc !== "" && sc !== null && sc !== undefined && sc !== "A";
                  const pct = graded ? Math.round((Number(sc) * 100) / Number(t.max)) + "%" : null;
                  const sum = results(t.scores, t.max);
                  return (
                    <tr key={t.seq}>
                      <td>
                        <b>{t.name}</b>
                        {t.remarks?.[student.id] && <small className="wrap">{t.remarks[student.id]}</small>}
                      </td>
                      <td>{fmt(t.date)}</td>
                      <td>
                        {sc === "A" ? (
                          <span className="badge bad">Absent</span>
                        ) : !graded ? (
                          <span className="badge warn">Pending</span>
                        ) : (
                          <b>{sc}/{t.max} ({pct})</b>
                        )}
                      </td>
                      <td>{sum.avg != null ? sum.avg + "%" : "—"}</td>
                      <td>
                        <div className="actions">
                          <button type="button" className="link" onClick={() => show("Test image", { event: t, student })}>
                            Report
                          </button>
                          {recordActions("Exam", t, student.id)}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {!studentTests.length && <p className="empty">No tests recorded for this student yet.</p>}
          </div>
        </>
      )}

      {tab === "notes" && (
        <>
          <form onSubmit={addNote} className="item-card" style={{ marginBottom: 14 }}>
            <div className="pair">
              <label>
                Type
                <select value={noteCat} onChange={(e) => setNoteCat(e.target.value)}>
                  <option>Note</option>
                  <option>Remark</option>
                  <option>Document</option>
                </select>
              </label>
              {noteCat === "Document" && (
                <label>
                  Document title
                  <input value={docTitle} onChange={(e) => setDocTitle(e.target.value)} placeholder="e.g. Admission form copy" />
                </label>
              )}
            </div>
            <label>
              Details
              <textarea rows={2} value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Add internal note, teacher remark, or document reference…" required />
            </label>
            <button type="submit" className="primary" disabled={busy || !noteText.trim()}>
              <Plus /> Save entry
            </button>
          </form>

          <h3>Notes &amp; documents ({notes.length})</h3>
          {notes.length ? (
            <div className="card-list" style={{ marginBottom: 14 }}>
              {notes.map((n) => (
                <div className="item-card" key={n.id}>
                  <div className="row">
                    <span className="badge gold">{n.category}</span>
                    <small>{fmt(n.date)}</small>
                  </div>
                  {n.docTitle && <b>{n.docTitle}</b>}
                  <small style={{ color: "#fff" }}>{n.note}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No internal notes recorded.</p>
          )}

          <h3>Parent communication history ({comms.length})</h3>
          {comms.length ? (
            <div className="card-list">
              {comms.map((c) => (
                <div className="item-card" key={c.id}>
                  <div className="row">
                    <span className="badge ok">{c.category}</span>
                    <span className="badge muted">{c.status}</span>
                  </div>
                  <small style={{ color: "#fff" }}>{c.message}</small>
                  <small>{c.channel} · {fmt(c.refDate)}</small>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No communications logged for this student.</p>
          )}
        </>
      )}
    </div>
  );
}
