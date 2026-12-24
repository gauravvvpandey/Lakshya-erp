"use client";
import { useEffect, useState } from "react";
import {
  Download,
  MessageCircle,
  Layers,
  Settings,
  History,
  ShieldCheck,
  KeyRound,
  LogOut,
  Plus,
  Trash2,
  CalendarOff,
  GraduationCap,
  Upload,
} from "lucide-react";
import { money, fmt, fmtDateTime, nextPrefixedId } from "../data";
import { grades, groupName } from "../cycles";
import { getLog } from "../monthly";

const WA_TEMPLATES = [
  { key: "lakshya_absent", cat: "Absence alert", body: "Dear Parent, {{student}} was marked absent from Lakshya Educational Hub on {{date}}. Please let us know the reason." },
  { key: "lakshya_receipt", cat: "Fee receipt", body: "Namaste! We received {{amount}} towards tuition fees for {{student}} ({{period}}). Thank you — Lakshya Educational Hub." },
  { key: "lakshya_fee_reminder", cat: "Fee reminder", body: "Namaste, friendly reminder that tuition fee of {{amount}} for {{student}} is due on {{date}}. — Lakshya Educational Hub." },
  { key: "lakshya_monthly", cat: "Monthly attendance", body: "Monthly attendance summary for {{student}} ({{month}}): {{present}} of {{total}} marked days present." },
  { key: "lakshya_result", cat: "Test report", body: "Assessment update for {{student}}: {{test}} — {{score}} (Class avg: {{avg}}). Please review together." },
  { key: "lakshya_announcement", cat: "Announcement", body: "Important update from Lakshya Educational Hub: {{message}}" },
  { key: "lakshya_followup", cat: "Admission follow-up", body: "Namaste {{parent}}, following up on your admission enquiry for {{student}} at Lakshya Educational Hub, Kim." },
];

export default function MoreView({
  initialTab = "reports",
  students,
  batches,
  sessions,
  allFees,
  expenses,
  tests,
  holidays,
  commLogs,
  settings,
  history,
  isOwner,
  admin,
  now,
  busy,
  connected,
  save,
  show,
  recordActions,
  exportCsv,
  manageAccess,
  logout,
  profile,
}) {
  const [tab, setTab] = useState(initialTab);
  const [month, setMonth] = useState(now.slice(0, 7));
  const [auditOnly, setAuditOnly] = useState(false);
  const [commStudent, setCommStudent] = useState(students.find((s) => !s.end)?.id || "");
  const [commTpl, setCommTpl] = useState(WA_TEMPLATES[5].key);
  const [commMsg, setCommMsg] = useState("Holiday / timing update from Lakshya Educational Hub.");
  const [restoreResult, setRestoreResult] = useState(null);
  const [selectedPromote, setSelectedPromote] = useState([]);
  const [promoBatch, setPromoBatch] = useState("");
  const [promoYear, setPromoYear] = useState("2027-28");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const active = students.filter((s) => !s.end);
  const validFees = allFees.filter((f) => !f.voided);

  async function handleBackupDownload() {
    const r = await fetch("/api/backup", { cache: "no-store" });
    if (!r.ok) return alert("Backup download failed (owner only).");
    const blob = await r.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lakshya-backup-v2-${now}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  async function handleValidateRestore(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreResult(null);
    try {
      const json = JSON.parse(await file.text());
      const r = await fetch("/api/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Lakshya": "1" },
        body: JSON.stringify(json),
      });
      const result = await r.json();
      setRestoreResult(result);
    } catch {
      setRestoreResult({ valid: false, issues: ["Could not parse JSON backup file."] });
    }
    e.target.value = "";
  }

  function logAndShareComm(e) {
    e.preventDefault();
    const s = students.find((x) => x.id === commStudent);
    const tpl = WA_TEMPLATES.find((t) => t.key === commTpl);
    save({
      kind: "CommLog",
      id: nextPrefixedId("CM", commLogs),
      studentId: s?.id || "",
      recipientName: s?.parent || s?.name || "All parents",
      phone: s?.phone || "",
      category: tpl?.cat || "Announcement",
      channel: "WhatsApp (manual)",
      templateKey: commTpl,
      message: commMsg.trim(),
      status: "Ready to share",
    });
    if (s?.phone) {
      const digits = String(s.phone).replace(/\D/g, "").slice(-10);
      if (/^[6-9]\d{9}$/.test(digits)) {
        window.open(`https://wa.me/91${digits}?text=${encodeURIComponent(commMsg.trim())}`, "_blank", "noreferrer");
      }
    }
  }

  function runPromotion() {
    if (!selectedPromote.length) return;
    if (!confirm(`Promote ${selectedPromote.length} student(s) to the next class & academic year ${promoYear}? Historical attendance, fees, and tests remain intact.`)) return;
    const changes = [];
    selectedPromote.forEach((id) => {
      const s = students.find((x) => x.id === id);
      if (!s) return;
      const nextGrade = Number(s.grade) >= 12 ? s.grade : String(Number(s.grade) + 1);
      const nextStatus = Number(s.grade) >= 12 ? "Graduated" : "Active";
      changes.push({ id, fromGrade: s.grade, toGrade: nextGrade, status: nextStatus });
      save({
        ...s,
        kind: "Student",
        grade: nextGrade,
        batch: promoBatch || s.batch,
        academicYear: promoYear,
        status: nextStatus,
        ...(nextStatus === "Graduated" ? { end: now } : {}),
      });
    });
    setSelectedPromote([]);
  }

  return (
    <>
      <div className="tabs" role="tablist">
        {[
          ["reports", "Reports & Exports"],
          ["comms", "Communication"],
          ["batches", "Batches & Holidays"],
          ["settings", "Year & Settings"],
          ...(isOwner ? [["activity", "Activity log"], ["backup", "Backup & Protection"]] : []),
        ].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "reports" && (
        <section>
          <div className="row" style={{ marginBottom: 14 }}>
            <div>
              <h2>Monthly attendance reports · {fmt(month)}</h2>
              <small>Scheduled monthly report generation target: 1st of every month. Automated WhatsApp sending remains off until API is connected.</small>
            </div>
            <div className="actions">
              <input type="month" value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
              <button
                type="button"
                onClick={() =>
                  exportCsv(`attendance-${month}`, [
                    ["Date", "Student ID", "Name", "Status"],
                    ...Object.values(sessions)
                      .filter((e) => e.date.startsWith(month))
                      .flatMap((e) => Object.entries(e.marks || {}).map(([id, v]) => [e.date, id, students.find((s) => s.id === id)?.name || id, v])),
                  ])
                }
              >
                <Download /> Attendance CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(`academics-tests`, [
                    ["Test", "Class/Board", "Date", "Max", "Graded", "Average %", "Highest", "Lowest", "Absent", "Missing"],
                    ...tests.map((t) => [t.name, t.batch, t.date, t.max, t.summary?.count ?? "", t.summary?.avg ?? "", t.summary?.high ?? "", t.summary?.low ?? "", t.summary?.absent ?? "", t.summary?.missing ?? ""]),
                  ])
                }
              >
                <Download /> Tests CSV
              </button>
            </div>
          </div>

          <div className="scroll">
            <table>
              <thead><tr><th>Student</th><th>Present</th><th>Absent</th><th>Holidays</th><th>Rate</th><th>Report</th></tr></thead>
              <tbody>
                {active.map((s) => {
                  const log = getLog(sessions, s, month, holidays, settings.excludeHolidays);
                  const rate = log.count ? Math.round((log.present * 100) / log.count) + "%" : "—";
                  return (
                    <tr key={s.id}>
                      <td>{profile(s)}</td>
                      <td>{log.present}</td>
                      <td>{log.absent}</td>
                      <td>{log.holidays}</td>
                      <td><b>{rate}</b></td>
                      <td>
                        <button type="button" className="primary" onClick={() => show("Attendance image", { student: s, period: month })}>
                          PNG / PDF
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {tab === "comms" && (
        <>
          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2>WhatsApp Communication Centre</h2>
              <span className={connected ? "badge ok" : "badge warn"}>
                {connected ? "Provider connected" : "Manual share mode"}
              </span>
            </div>
            <div className="hint" style={{ marginBottom: 14 }}>
              Official WhatsApp Cloud API / OpenWA is {connected ? "active" : "not configured"}. No automatic messages are sent. All messages prepare clean manual WhatsApp drafts logged honestly below.
            </div>
            <form onSubmit={logAndShareComm}>
              <div className="pair">
                <label>
                  Recipient student
                  <select value={commStudent} onChange={(e) => setCommStudent(e.target.value)}>
                    {active.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.phone || "No phone"})</option>)}
                  </select>
                </label>
                <label>
                  Template
                  <select
                    value={commTpl}
                    onChange={(e) => {
                      const t = WA_TEMPLATES.find((x) => x.key === e.target.value);
                      setCommTpl(e.target.value);
                      if (t) setCommMsg(t.body);
                    }}
                  >
                    {WA_TEMPLATES.map((t) => <option key={t.key} value={t.key}>{t.cat}</option>)}
                  </select>
                </label>
              </div>
              <label>
                Message text
                <textarea rows={3} value={commMsg} onChange={(e) => setCommMsg(e.target.value)} required />
              </label>
              <button type="submit" className="primary" disabled={busy}>
                <MessageCircle /> Log &amp; open WhatsApp draft
              </button>
            </form>
          </section>

          <section>
            <h2 style={{ marginBottom: 10 }}>Communication history ({commLogs.length})</h2>
            <div className="card-list">
              {commLogs.map((c) => (
                <div className="item-card" key={c.id}>
                  <div className="row">
                    <div>
                      <b>{c.recipientName || "Recipient"}</b> <span className="badge gold">{c.category}</span>
                      <small>{c.channel} · {fmt(c.refDate)}</small>
                    </div>
                    <span className="badge warn">{c.status}</span>
                  </div>
                  <small style={{ color: "#fff" }}>{c.message}</small>
                </div>
              ))}
              {!commLogs.length && <p className="empty">No communication entries logged yet.</p>}
            </div>
          </section>
        </>
      )}

      {tab === "batches" && (
        <div className="two-col">
          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2><Layers style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Batches ({batches.length})</h2>
              <button type="button" className="primary" onClick={() => show("Batch")}><Plus /> New batch</button>
            </div>
            {batches.map((b) => (
              <div className="line" key={b.name}>
                <div><b>{b.name}</b><small>{b.subject} · {b.time} · {active.filter((s) => s.batch === b.name).length} students</small></div>
                {recordActions("Batch", b)}
              </div>
            ))}
          </section>

          <section>
            <div className="row" style={{ marginBottom: 10 }}>
              <h2><CalendarOff style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Institute holidays ({holidays.length})</h2>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const date = prompt("Holiday date (YYYY-MM-DD):", now);
                  const name = date ? prompt("Holiday name:") : "";
                  if (date && name) save({ kind: "Holiday", date, name: name.trim(), active: true });
                }}
              >
                <Plus /> Add holiday
              </button>
            </div>
            {holidays.map((h) => (
              <div className="line" key={h.date}>
                <div><b>{h.name}</b><small>{fmt(h.date)}</small></div>
                <button type="button" className="danger-link" disabled={busy} onClick={() => save({ kind: "Holiday", date: h.date, active: false })}>
                  <Trash2 />
                </button>
              </div>
            ))}
            {!holidays.length && <p className="empty">No holidays recorded.</p>}
          </section>
        </div>
      )}

      {tab === "settings" && (
        <div className="two-col">
          <section>
            <h2 style={{ marginBottom: 12 }}><Settings style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Institute &amp; branding</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const d = Object.fromEntries(new FormData(e.currentTarget));
                save({
                  kind: "Settings",
                  values: {
                    instituteName: d.instituteName,
                    shortName: d.shortName,
                    tagline: d.tagline,
                    location: d.location,
                    academicYear: d.academicYear,
                    receiptTerms: d.receiptTerms,
                    excludeHolidays: d.excludeHolidays === "on",
                  },
                });
              }}
            >
              <label>Institute name<input name="instituteName" defaultValue={settings.instituteName} /></label>
              <div className="pair">
                <label>Short brand<input name="shortName" defaultValue={settings.shortName} /></label>
                <label>Active academic year<input name="academicYear" defaultValue={settings.academicYear} /></label>
              </div>
              <label>Tagline<input name="tagline" defaultValue={settings.tagline} /></label>
              <label>Location<input name="location" defaultValue={settings.location} /></label>
              <label>Receipt terms<input name="receiptTerms" defaultValue={settings.receiptTerms} /></label>
              <label className="opt">
                <input type="checkbox" name="excludeHolidays" defaultChecked={settings.excludeHolidays !== false} />
                Exclude marked holidays from attendance % calculations
              </label>
              <div className="actions">
                {isOwner && <button type="submit" className="primary" disabled={busy}>Save settings</button>}
                <button type="button" onClick={manageAccess}><KeyRound /> Admin logins</button>
                <button type="button" onClick={logout}><LogOut /> Sign out</button>
              </div>
              {!isOwner && <small>Only the owner account ({admin.id} is secondary) can change institute settings.</small>}
            </form>
          </section>

          <section>
            <h2 style={{ marginBottom: 10 }}><GraduationCap style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Academic year promotion</h2>
            <p style={{ fontSize: 13.5, marginBottom: 12 }}>
              Promote selected students to the next class while preserving all original `SBxxxx` IDs, joining dates, historical payments, attendance, and test results.
            </p>
            <div className="pair" style={{ marginBottom: 10 }}>
              <label>Target year<input value={promoYear} onChange={(e) => setPromoYear(e.target.value)} /></label>
              <label>Reassign batch (optional)<select value={promoBatch} onChange={(e) => setPromoBatch(e.target.value)}><option value="">Keep current</option>{batches.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
            </div>
            <div className="card-list" style={{ maxHeight: 230, overflow: "auto", marginBottom: 12 }}>
              {active.slice(0, 50).map((s) => (
                <label key={s.id} className="opt" style={{ padding: "4px 6px" }}>
                  <input
                    type="checkbox"
                    checked={selectedPromote.includes(s.id)}
                    onChange={(e) =>
                      setSelectedPromote(e.target.checked ? [...selectedPromote, s.id] : selectedPromote.filter((x) => x !== s.id))
                    }
                  />
                  <span>{s.name} ({s.id} · Class {s.grade} → {Number(s.grade) >= 12 ? "Graduated" : Number(s.grade) + 1})</span>
                </label>
              ))}
            </div>
            <button type="button" className="primary" disabled={!isOwner || busy || !selectedPromote.length} onClick={runPromotion}>
              Promote {selectedPromote.length} selected
            </button>
          </section>
        </div>
      )}

      {isOwner && tab === "activity" && (
        <section>
          <div className="row" style={{ marginBottom: 12 }}>
            <h2><History style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Owner audit log ({history.length})</h2>
            <div className="actions">
              <button type="button" className={!auditOnly ? "primary" : ""} onClick={() => setAuditOnly(false)}>All</button>
              <button type="button" className={auditOnly ? "primary" : ""} onClick={() => setAuditOnly(true)}>Voids &amp; deletions</button>
            </div>
          </div>
          <div className="scroll">
            <table>
              <thead><tr><th>Ref</th><th>Action</th><th>Details</th><th>Admin</th><th>When</th></tr></thead>
              <tbody>
                {history
                  .map((e, i) => ({ ...e, reference: i + 1 }))
                  .filter((e) => !auditOnly || ["Delete", "Void"].includes(e.kind) || /deleted|restored/i.test(e.recordAction || ""))
                  .reverse()
                  .slice(0, 120)
                  .map((e) => (
                    <tr key={e.reference}>
                      <td>#{e.reference}</td>
                      <td><b>{e.recordAction || e.kind}</b></td>
                      <td className="wrap">{[e.name || e.batch || e.note || e.date, e.target ? "Target: " + e.target : "", e.reason].filter(Boolean).join(" · ")}</td>
                      <td>{e.recordedBy || "—"}</td>
                      <td>{fmtDateTime(e.stamp)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {isOwner && tab === "backup" && (
        <div className="two-col">
          <section>
            <h2><ShieldCheck style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Export complete backup</h2>
            <p style={{ fontSize: 13.5, margin: "10px 0 14px" }}>
              Downloads all students, attendance, financial transactions, academics, syllabus, enquiries, settings, and audit logs with timestamp &amp; SHA-256 integrity checksum.
            </p>
            <div className="actions">
              <button type="button" className="primary" onClick={handleBackupDownload}><Download /> Full JSON backup</button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(`lakshya-all-fees-${now}`, [
                    ["Receipt", "Date", "Student ID", "Student", "Period", "Mode", "Amount", "Discount", "Voided"],
                    ...allFees.map((f) => [`REC-${String(f.seq).padStart(6, "0")}`, f.date, f.student, f.name, f.period, f.mode, f.amount, f.discount || 0, f.voided ? "Yes" : "No"]),
                  ])
                }
              >
                <Download /> Fees CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  exportCsv(`lakshya-all-students-${now}`, [
                    ["ID", "Name", "Parent", "Phone", "Class", "Board", "Batch", "Fee", "Joined", "Left"],
                    ...students.map((s) => [s.id, s.name, s.parent, s.phone, s.grade, s.board, s.batch, s.fee, s.join, s.end]),
                  ])
                }
              >
                <Download /> Students CSV
              </button>
            </div>
          </section>

          <section>
            <h2><Upload style={{ width: 17, height: 17, verticalAlign: -3, marginRight: 6 }} />Validate backup file</h2>
            <p style={{ fontSize: 13.5, margin: "10px 0 14px" }}>
              Safely verifies checksum, record structure, and duplicate IDs without overwriting live records.
            </p>
            <input type="file" accept=".json,application/json" onChange={handleValidateRestore} />
            {restoreResult && (
              <div className="hint" style={{ marginTop: 12 }}>
                <b>{restoreResult.valid ? "Backup valid ✓" : "Validation issues found"}</b>
                <br />
                {restoreResult.restorePolicy || restoreResult.error}
                {restoreResult.summary && (
                  <small style={{ display: "block", marginTop: 6 }}>
                    {restoreResult.summary.events} events · {restoreResult.summary.students} students · {restoreResult.summary.payments} payments
                  </small>
                )}
                {restoreResult.issues?.map((x, i) => <small key={i} className="error">{x}</small>)}
              </div>
            )}
          </section>
        </div>
      )}
    </>
  );
}
