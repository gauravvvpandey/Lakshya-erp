"use client";
import { useState } from "react";
import { Check, Download, CalendarOff, RotateCcw, Save } from "lucide-react";
import { fmt } from "../data";
import { boards, grades, groupName } from "../cycles";
import { AbsenceMessages } from "../DailyAttendanceReport";

export default function AttendanceView({
  students,
  batches,
  sessions,
  holidays,
  date,
  setDate,
  draft,
  setDraft,
  initialBatch,
  now,
  connected,
  busy,
  save,
  show,
  leave,
  recordActions,
  profile,
}) {
  const [batchFilter, setBatchFilter] = useState(initialBatch || "");
  const [gradeFilter, setGradeFilter] = useState("");
  const [boardFilter, setBoardFilter] = useState("");
  const [q, setQ] = useState("");

  const holiday = holidays.find((h) => h.date === date);
  const current = sessions[date];
  const roster = students.filter(
    (s) => (s.join || s.rosterFrom || "") <= date && (!s.end || s.end > date),
  );
  const marks = draft ?? current?.marks ?? {};

  const visibleRoster = roster
    .filter((s) => {
      if (batchFilter && s.batch !== batchFilter) return false;
      if (gradeFilter && s.grade !== gradeFilter) return false;
      if (boardFilter && s.board !== boardFilter) return false;
      if (!q.trim()) return true;
      return [s.name, s.id, groupName(s), s.batch].join(" ").toLowerCase().includes(q.toLowerCase());
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const pCount = roster.filter((s) => marks[s.id] === "P").length;
  const aCount = roster.filter((s) => marks[s.id] === "A").length;
  const uCount = Math.max(0, roster.length - pCount - aCount);

  const visibleP = visibleRoster.filter((s) => marks[s.id] === "P").length;
  const visibleA = visibleRoster.filter((s) => marks[s.id] === "A").length;

  function setMark(id, v) {
    setDraft({ ...(draft ?? current?.marks ?? {}), [id]: v });
  }

  function markAllPresent() {
    const next = { ...(draft ?? current?.marks ?? {}) };
    const targetList = visibleRoster;
    if (!targetList.length) return;
    if (visibleA > 0 && !confirm(`Replace ${visibleA} absent mark(s) with Present for the shown students?`)) return;
    for (const s of targetList) next[s.id] = "P";
    setDraft(next);
  }

  function handleSave() {
    const payloadMarks = {};
    for (const s of visibleRoster) {
      if (marks[s.id] === "P" || marks[s.id] === "A" || marks[s.id] === "U") {
        payloadMarks[s.id] = marks[s.id];
      }
    }
    if (!Object.keys(payloadMarks).length) return;
    save({
      kind: "Attendance",
      batch: batchFilter || (gradeFilter ? `Class ${gradeFilter}` : "All students"),
      date,
      marks: payloadMarks,
      send: connected && date === now,
    });
  }

  function toggleHoliday() {
    if (holiday) {
      if (confirm(`Remove holiday "${holiday.name}" for ${fmt(date)}?`)) {
        save({ kind: "Holiday", date, active: false });
      }
    } else {
      const name = prompt("Holiday title (e.g., Diwali Break, Sunday Off):");
      if (name && name.trim()) {
        save({ kind: "Holiday", date, name: name.trim(), note: "", active: true });
      }
    }
  }

  const changedCount = draft
    ? visibleRoster.filter((s) => (draft[s.id] || "U") !== (current?.marks?.[s.id] || "U")).length
    : 0;

  return (
    <section>
      <div className="row" style={{ marginBottom: 14 }}>
        <div>
          <h2>Attendance · {fmt(date)}</h2>
          <small>
            {pCount} present · {aCount} absent · {uCount} unmarked · {roster.length} enrolled
          </small>
        </div>
        <div className="actions">
          <input
            aria-label="Attendance date"
            type="date"
            max={now}
            value={date}
            onChange={(e) => {
              if (e.target.value && e.target.value <= now && leave()) {
                setDate(e.target.value);
                setDraft(null);
              }
            }}
          />
          <button type="button" onClick={toggleHoliday}>
            <CalendarOff /> {holiday ? "Unmark holiday" : "Mark holiday"}
          </button>
          {current && !draft && (
            <button type="button" className="primary" onClick={() => show("Daily attendance report", current)}>
              <Download /> Report PNG/PDF
            </button>
          )}
        </div>
      </div>

      {holiday && (
        <div className="hint" style={{ marginBottom: 14 }}>
          <b>Holiday: {holiday.name}</b> — Excluded from monthly attendance percentages by default.
        </div>
      )}

      {/* Batch & Class quick filters */}
      <div className="filter-bar att-filters">
        <select value={batchFilter} onChange={(e) => setBatchFilter(e.target.value)} aria-label="Batch filter">
          <option value="">All batches</option>
          {batches.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
        </select>
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} aria-label="Class filter">
          <option value="">All classes</option>
          {grades.map((g) => <option key={g} value={g}>Class {g}</option>)}
        </select>
        <select value={boardFilter} onChange={(e) => setBoardFilter(e.target.value)} aria-label="Board filter">
          <option value="">All boards</option>
          {boards.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <input type="search" placeholder="Filter by student name or ID…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      <div className="row" style={{ marginBottom: 12 }}>
        <small>
          Showing <b>{visibleRoster.length}</b> students ({visibleP}P · {visibleA}A)
          {current?.editedAt && " · Previously edited"}
        </small>
        <div className="actions">
          <button type="button" className="primary" onClick={markAllPresent} disabled={!visibleRoster.length}>
            <Check /> Mark all present
          </button>
          {draft && (
            <button type="button" onClick={() => setDraft(null)}>
              <RotateCcw /> Discard
            </button>
          )}
        </div>
      </div>

      {visibleRoster.map((s) => {
        const st = marks[s.id] || "U";
        return (
          <div className="att-row" key={s.id}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
              {profile(s)}
              <small className="classLabel">{s.batch || groupName(s)}</small>
            </div>
            <div className="att-toggle" role="group" aria-label={`Attendance for ${s.name}`}>
              <button
                type="button"
                className={st === "P" ? "P-active" : ""}
                onClick={() => setMark(s.id, "P")}
              >
                Present
              </button>
              <button
                type="button"
                className={st === "A" ? "A-active" : ""}
                onClick={() => setMark(s.id, "A")}
              >
                Absent
              </button>
              <button
                type="button"
                className={st === "U" ? "U-active" : ""}
                onClick={() => setMark(s.id, "U")}
                title="Leave unmarked"
              >
                —
              </button>
            </div>
          </div>
        );
      })}

      {!visibleRoster.length ? (
        <p className="empty">No students enrolled on {fmt(date)} matching these filters.</p>
      ) : (
        <div className={draft ? "row dock dock-dirty" : "att-footer-static"} style={{ marginTop: 14 }}>
          <small>
            {draft ? `Unsaved (${changedCount || "edited"})` : current ? "Saved to register" : "Not yet saved"}
          </small>
          <div className="actions" style={{ flexWrap: "nowrap" }}>
            {!draft && current && recordActions("Attendance", current)}
            {draft && (
              <button
                type="button"
                className="primary"
                disabled={busy || !visibleRoster.some((s) => ["P", "A", "U"].includes(marks[s.id]))}
                onClick={handleSave}
              >
                <Save /> {busy ? "Saving…" : "Save attendance"}
              </button>
            )}
          </div>
        </div>
      )}

      {current && !draft && (
        <details style={{ marginTop: 16 }}>
          <summary>Individual absence WhatsApp messages</summary>
          <AbsenceMessages event={current} students={roster} connected={connected} />
        </details>
      )}
    </section>
  );
}
