"use client";
import { useEffect, useState } from "react";
import { boards, grades, audience, groupName, results, notice } from "./cycles";
import { today, fmt, SUBJECTS, SYLLABUS_STATUSES, nextPrefixedId } from "./data";
import { BookOpen, ClipboardCheck, Plus, CheckCircle2, Trash2 } from "lucide-react";

const presets = ["Finish exercise", "Revise chapter", "Complete worksheet", "Practise questions", "Read pages"];
const examTypes = ["Unit test", "Chapter test", "Weekly test", "Mid-term", "Prelim", "Board mock"];

export function Composer({ kind, students, save, busy, connected }) {
  const now = today();
  const exam = kind === "Exam";
  const first = students.find((s) => s.grade && s.board && !s.end);
  const [grade, G] = useState(first?.grade || "10");
  const [board, B] = useState(first?.board || "CBSE");
  const [subject, S] = useState(SUBJECTS[0]);
  const [examType, setExamType] = useState(examTypes[0]);
  const [day, D] = useState(now);
  const [max, M] = useState(25);
  const [scores, R] = useState({});
  const [remarks, setRemarks] = useState({});
  const [note, N] = useState("");
  const [title, T] = useState("");
  const [extra, X] = useState("");

  const list = audience(students, grade, board, exam ? day : now);
  const ready = list.filter((s) => s.optIn && s.phone).length;
  const fullScores = Object.fromEntries(list.map((s) => [s.id, scores[s.id] ?? ""]));
  const summary = results(fullScores, max);
  const name = (subject === "Other" ? extra : subject) + (title.trim() ? " · " + title.trim() : "");
  const target = "Class " + grade + " · " + board;

  function choose(label, values, v, set) {
    return (
      <label>
        {label}
        <select value={v} onChange={(e) => set(e.target.value)}>
          {values.map((x) => <option key={x}>{x}</option>)}
        </select>
      </label>
    );
  }

  function submit(e) {
    e.preventDefault();
    if (!list.length || (!exam && !note.trim())) return;
    const data = {
      kind,
      grade,
      board,
      batch: target,
      date: day,
      name,
      ids: list.map((s) => s.id),
      send: connected && ready > 0,
    };
    save(
      exam
        ? { ...data, examType, scores: fullScores, remarks, max: Number(max), summary }
        : { ...data, note: note.trim() },
    );
  }

  return (
    <form onSubmit={submit}>
      <div className="pair">
        {choose("Class", grades, grade, G)}
        {choose("Board", boards, board, B)}
      </div>
      <small className="hint">{target} · {list.length} students enrolled</small>
      <div className="pair">
        {choose("Subject", SUBJECTS, subject, S)}
        {exam && choose("Exam type", examTypes, examType, setExamType)}
      </div>
      {subject === "Other" && (
        <label>Subject name<input required value={extra} maxLength={55} onChange={(e) => X(e.target.value)} /></label>
      )}
      {exam && (
        <label>
          Test topic (optional)
          <input placeholder="e.g. Trigonometry & Identities" maxLength={65} value={title} onChange={(e) => T(e.target.value)} />
        </label>
      )}
      {!exam && (
        <>
          <div className="actions">
            {presets.map((x) => <button key={x} type="button" onClick={() => N(x + " ")}>{x}</button>)}
          </div>
          <label>
            Assignment
            <textarea required rows={3} maxLength={420} placeholder="Exercise 3.2, questions 1–6" value={note} onChange={(e) => N(e.target.value)} />
          </label>
        </>
      )}
      <div className="pair">
        <label>
          {exam ? "Test date" : "Due date"}
          <input type="date" required value={day} min={!exam ? now : undefined} onChange={(e) => D(e.target.value)} />
        </label>
        {exam && (
          <label>
            Maximum marks
            <input type="number" min={1} max={10000} required value={max} onChange={(e) => M(e.target.value)} />
          </label>
        )}
      </div>

      {exam && list.length > 0 && (
        <>
          <small className="hint">
            Leave marks blank to create a test with <b>pending marks</b> — blank entries are never counted as zero. Press Enter to jump down quickly.
          </small>
          {list.map((s, i) => (
            <div key={s.id} style={{ display: "grid", gap: 6, paddingBottom: 8, borderBottom: "1px solid #ffffff1a" }}>
              <div className="score">
                <b>{s.name}<small>{s.id}</small></b>
                <input
                  aria-label={"Marks for " + s.name}
                  data-score={i}
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  max={max}
                  placeholder="—"
                  disabled={scores[s.id] === "A"}
                  value={scores[s.id] === "A" ? "" : (scores[s.id] ?? "")}
                  onChange={(e) => R({ ...scores, [s.id]: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      const inputs = Array.from(e.target.form.querySelectorAll("[data-score]:enabled"));
                      inputs[inputs.indexOf(e.target) + 1]?.focus();
                    }
                  }}
                />
                <button
                  type="button"
                  className={scores[s.id] === "A" ? "A" : ""}
                  onClick={() => R({ ...scores, [s.id]: scores[s.id] === "A" ? "" : "A" })}
                >
                  Absent
                </button>
              </div>
              <input
                placeholder="Teacher remark (optional)"
                maxLength={160}
                value={remarks[s.id] || ""}
                onChange={(e) => setRemarks({ ...remarks, [s.id]: e.target.value })}
              />
            </div>
          ))}
          <small>
            {summary.count} graded · {summary.absent} absent · {summary.missing} pending · Avg {summary.avg ?? "—"}%
          </small>
        </>
      )}

      {!list.length && <p className="empty">No students in this class &amp; board yet.</p>}

      <div className="dock">
        <button disabled={busy || !list.length} className="primary">
          {busy ? "Saving…" : exam ? (summary.pending ? "Save test (marks pending)" : "Save results & reports") : "Assign homework"}
        </button>
      </div>
    </form>
  );
}

export function Academic({
  students,
  batches,
  tests,
  hw,
  syllabus,
  initialTab = "tests",
  show,
  save,
  busy,
  table,
  btn,
  del,
  now,
}) {
  const [tab, setTab] = useState(initialTab);
  const [syBoard, setSyBoard] = useState("CBSE");
  const [syGrade, setSyGrade] = useState("10");
  const [sySubject, setSySubject] = useState("Mathematics");
  const [syBatch, setSyBatch] = useState("");
  const [syChapter, setSyChapter] = useState("");
  const [syTopic, setSyTopic] = useState("");
  const [syPlanned, setSyPlanned] = useState(now);
  const [filterStatus, setFilterStatus] = useState("");

  useEffect(() => {
    if (initialTab) setTab(initialTab);
  }, [initialTab]);

  const unassigned = students.filter((s) => !s.end && (!s.grade || !s.board)).length;

  // Syllabus completion stats
  const syDone = syllabus.filter((c) => ["Completed", "Revised", "Test completed"].includes(c.status)).length;
  const syPct = syllabus.length ? Math.round((syDone * 100) / syllabus.length) : 0;
  const syFiltered = syllabus.filter((c) => !filterStatus || c.status === filterStatus);

  function addChapter(e) {
    e.preventDefault();
    if (!syChapter.trim()) return;
    save({
      kind: "Syllabus",
      id: nextPrefixedId("SY", syllabus),
      board: syBoard,
      grade: syGrade,
      subject: sySubject,
      batch: syBatch,
      chapter: syChapter.trim(),
      topic: syTopic.trim(),
      status: "Not started",
      plannedDate: syPlanned,
      actualDate: "",
      notes: "",
    });
    setSyChapter("");
    setSyTopic("");
  }

  return (
    <>
      <div className="tabs" role="tablist">
        {[
          ["tests", `Tests & marks (${tests.length})`],
          ["homework", `Homework (${hw.length})`],
          ["syllabus", `Syllabus tracker (${syPct}%)`],
        ].map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? "active" : ""} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>

      {!!unassigned && (
        <section className="hint" style={{ marginBottom: 14 }}>
          {unassigned} active student(s) need a class and board assigned before tests or homework can include them.
        </section>
      )}

      {tab === "tests" && (
        <>
          <section>
            <div className="row" style={{ marginBottom: 12 }}>
              <h2>Assessments &amp; marks entry</h2>
              {btn("Create test / enter marks", () => show("Exam"), ClipboardCheck, "primary")}
            </div>
            {table(
              ["Test", "Class & Board", "Date", "Average", "High / Low", "Status", "Actions"],
              tests
                .slice()
                .reverse()
                .map((e) => {
                  const v = results(e.scores, e.max);
                  return [
                    <span><b>{e.name}</b><small>{e.examType || "Test"} · Max {e.max}</small></span>,
                    e.batch,
                    fmt(e.date),
                    v.count ? v.avg + "%" : "—",
                    v.count ? `${v.high} / ${v.low}` : "—",
                    v.pending ? <span className="badge warn">{v.missing} pending</span> : <span className="badge ok">Complete</span>,
                    <div className="actions">
                      {btn(v.pending ? "Enter marks" : "Reports", () => show(v.pending ? "Edit record" : "Messages", v.pending ? { entity: "Exam", item: e } : e), null, "link")}
                      {del("Exam", e)}
                    </div>,
                  ];
                }),
            )}
          </section>

          <section>
            <h2>Student performance trends</h2>
            {table(
              ["Student", "Class", "Graded", "Average", "Latest", "Trend"],
              students
                .filter((s) => !s.end)
                .map((s) => {
                  const marks = tests
                    .filter((t) => {
                      const sc = t.scores?.[s.id];
                      return sc != null && sc !== "" && sc !== "A" && Number.isFinite(Number(sc));
                    })
                    .sort((a, b) => a.date.localeCompare(b.date))
                    .map((t) => (100 * Number(t.scores[s.id])) / Number(t.max));
                  const n = marks.length;
                  const delta = n > 1 ? Math.round(marks[n - 1] - marks[n - 2]) : 0;
                  return [
                    btn(s.name, () => show("Profile", s), null, "link"),
                    groupName(s),
                    n,
                    n ? Math.round(marks.reduce((a, b) => a + b, 0) / n) + "%" : "—",
                    n ? Math.round(marks[n - 1]) + "%" : "—",
                    n > 1 ? (
                      <span className={`badge ${delta > 0 ? "ok" : delta < 0 ? "bad" : "muted"}`}>
                        {delta > 0 ? "+" : ""}{delta} pts
                      </span>
                    ) : "—",
                  ];
                }),
            )}
          </section>
        </>
      )}

      {tab === "homework" && (
        <section>
          <div className="row" style={{ marginBottom: 12 }}>
            <h2>Homework assignments</h2>
            {btn("Assign homework", () => show("Homework"), BookOpen, "primary")}
          </div>
          {table(
            ["Assignment", "Class & Board", "Due", "Students", "Actions"],
            hw
              .slice()
              .reverse()
              .map((e) => [
                <b>{e.name}<small className="wrap">{e.note}</small></b>,
                e.batch,
                fmt(e.date),
                e.ids?.length ?? "—",
                <div className="actions">
                  {e.ids ? btn("Drafts", () => show("Messages", e), null, "link") : "—"}
                  {del("Homework", e)}
                </div>,
              ]),
          )}
        </section>
      )}

      {tab === "syllabus" && (
        <>
          <div className="kpi-grid compact">
            <div className="kpi-card hero">
              <i><CheckCircle2 /></i>
              <div>
                <small>Overall completion</small>
                <strong>{syPct}%</strong>
                <span className="sub">{syDone} of {syllabus.length} chapters done</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><BookOpen /></i>
              <div>
                <small>Revision pending</small>
                <strong>{syllabus.filter((c) => c.status === "Revision pending").length}</strong>
                <span className="sub">Surfaced in Lakshya Pulse</span>
              </div>
            </div>
            <div className="kpi-card">
              <i><ClipboardCheck /></i>
              <div>
                <small>In progress</small>
                <strong>{syllabus.filter((c) => c.status === "In progress").length}</strong>
                <span className="sub">Active lessons</span>
              </div>
            </div>
          </div>

          <section>
            <h2 style={{ marginBottom: 12 }}>Add syllabus chapter</h2>
            <form onSubmit={addChapter}>
              <div className="three-col">
                <label>Board<select value={syBoard} onChange={(e) => setSyBoard(e.target.value)}>{boards.map((b) => <option key={b}>{b}</option>)}</select></label>
                <label>Class<select value={syGrade} onChange={(e) => setSyGrade(e.target.value)}>{grades.map((g) => <option key={g} value={g}>Class {g}</option>)}</select></label>
                <label>Subject<select value={sySubject} onChange={(e) => setSySubject(e.target.value)}>{SUBJECTS.map((s) => <option key={s}>{s}</option>)}</select></label>
              </div>
              <div className="three-col">
                <label>Chapter name<input required value={syChapter} onChange={(e) => setSyChapter(e.target.value)} placeholder="e.g. Ch 8: Trigonometry" /></label>
                <label>Key topic<input value={syTopic} onChange={(e) => setSyTopic(e.target.value)} placeholder="Identities & applications" /></label>
                <label>Planned completion<input type="date" value={syPlanned} onChange={(e) => setSyPlanned(e.target.value)} /></label>
              </div>
              <div className="row">
                <select value={syBatch} onChange={(e) => setSyBatch(e.target.value)} aria-label="Batch">
                  <option value="">All batches</option>
                  {batches.map((b) => <option key={b.name}>{b.name}</option>)}
                </select>
                <button type="submit" className="primary" disabled={busy || !syChapter.trim()}>
                  <Plus /> Add chapter
                </button>
              </div>
            </form>
          </section>

          <section>
            <div className="row" style={{ marginBottom: 12 }}>
              <h2>Chapter tracker ({syFiltered.length})</h2>
              <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} aria-label="Filter syllabus status">
                <option value="">All statuses</option>
                {SYLLABUS_STATUSES.map((st) => <option key={st}>{st}</option>)}
              </select>
            </div>
            <div className="card-list">
              {syFiltered.map((c) => (
                <div className="item-card" key={c.id}>
                  <div className="row">
                    <div>
                      <b>{c.chapter}</b>
                      <small>Class {c.grade} · {c.board} · {c.subject}{c.batch ? ` · ${c.batch}` : ""}</small>
                      {c.topic && <small>{c.topic}</small>}
                    </div>
                    <div className="actions">
                      <select
                        value={c.status}
                        aria-label={`Status for ${c.chapter}`}
                        disabled={busy}
                        onChange={(e) =>
                          save({
                            ...c,
                            kind: "Syllabus",
                            status: e.target.value,
                            actualDate: ["Completed", "Revised", "Test completed"].includes(e.target.value) && !c.actualDate ? now : c.actualDate,
                          })
                        }
                      >
                        {SYLLABUS_STATUSES.map((st) => <option key={st}>{st}</option>)}
                      </select>
                      <button
                        type="button"
                        className="danger-link"
                        disabled={busy}
                        onClick={() => confirm(`Remove "${c.chapter}"?`) && save({ kind: "Syllabus", id: c.id, deleted: true })}
                      >
                        <Trash2 />
                      </button>
                    </div>
                  </div>
                  <div className="row">
                    <small>Planned: {c.plannedDate ? fmt(c.plannedDate) : "—"}</small>
                    <small>Actual: {c.actualDate ? fmt(c.actualDate) : "—"}</small>
                  </div>
                </div>
              ))}
              {!syFiltered.length && <p className="empty">No syllabus chapters added yet.</p>}
            </div>
          </section>
        </>
      )}
    </>
  );
}

export function Messages({ event: e, students, show }) {
  const exam = e.kind === "Exam";
  const v = exam ? results(e.scores, e.max) : null;
  return (
    <>
      <h2>{e.name}</h2>
      <p>{e.batch} · {fmt(e.date)}</p>
      {exam && (
        <div className="hint">
          {v.count} graded · {v.absent} absent · {v.missing} pending · Average {v.count ? v.avg + "%" : "—"} · High {v.high ?? "—"}/{e.max}
        </div>
      )}
      {!exam && <p>{e.note}</p>}
      {(e.ids || Object.keys(e.scores || {})).map((id) => {
        const s = students.find((x) => x.id === id);
        if (!s) return null;
        const parts = notice({ ...e, summary: v }, id);
        const msg =
          "Lakshya · " + s.name + " · " + e.batch + "\n" +
          (exam
            ? `${parts[0]} · ${parts[1]}\nResult: ${parts[2]} · Class average: ${parts[3]}`
            : `${parts[0]} homework: ${parts[1]}\nDue: ${parts[2]}`);
        const status = e.delivery?.[id] || "Draft";
        return (
          <div key={id} className="line">
            <div>
              <b>{s.name}</b>
              <small>{exam ? parts[2] + " · " : ""}{status}</small>
            </div>
            {exam && (
              <button type="button" className="primary" onClick={() => show("Test image", { event: e, student: s })}>
                PNG / PDF
              </button>
            )}
            {!exam && s.phone && (
              <a rel="noreferrer" target="_blank" href={`https://wa.me/91${s.phone.replace(/\D/g, "").slice(-10)}?text=${encodeURIComponent(msg)}`}>
                WhatsApp draft
              </a>
            )}
          </div>
        );
      })}
    </>
  );
}
