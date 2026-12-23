"use client";
import { useState } from "react";
import { boards, grades, audience, groupName, results, notice } from "./cycles";
import { today, fmt } from "./data";
import { BookOpen, ClipboardCheck, Send } from "lucide-react";
const subjects = [
  "Mathematics",
  "Science",
  "English",
  "Gujarati",
  "Hindi",
  "Social Science",
  "Physics",
  "Chemistry",
  "Biology",
  "Accounts",
  "Other",
];
const presets = [
  "Finish exercise",
  "Revise chapter",
  "Complete worksheet",
  "Practise questions",
  "Read pages",
];
export function Composer({ kind, students, save, busy, connected }) {
  const now = today(),
    exam = kind === "Exam",
    first = students.find((s) => s.grade && s.board && !s.end);
  const [grade, G] = useState(first?.grade || "8"),
    [board, B] = useState(first?.board || "CBSE"),
    [subject, S] = useState(subjects[0]),
    [day, D] = useState(now),
    [max, M] = useState(20),
    [scores, R] = useState({}),
    [note, N] = useState(""),
    [title, T] = useState(""),
    [extra, X] = useState("");
  const list = audience(students, grade, board, exam ? day : now),
    ready = list.filter((s) => s.optIn && s.phone).length,
    subset = Object.fromEntries(
      list
        .filter((s) => scores[s.id] != null && scores[s.id] !== "")
        .map((s) => [s.id, scores[s.id]]),
    ),
    summary = results(subset, max);
  const name =
    (subject === "Other" ? extra : subject) +
    (title.trim() ? " · " + title.trim() : "");
  const target = "Class " + grade + " · " + board;
  function choose(label, values, v, set) {
    return (
      <label>
        {label}
        <select value={v} onChange={(e) => set(e.target.value)}>
          {values.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
    );
  }
  function submit(e) {
    e.preventDefault();
    if (
      !list.length ||
      (!exam && !note.trim()) ||
      (exam && Object.keys(subset).length !== list.length)
    )
      return;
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
        ? { ...data, scores: subset, max, summary }
        : { ...data, note: note.trim() },
    );
  }
  return (
    <form onSubmit={submit}>
      <div className="pair">
        {choose("Standard", grades, grade, G)}
        {choose("Board", boards, board, B)}
      </div>
      <small className="hint">
        {target} · {list.length} students{" "}
        {connected ? " · " + ready + " opted in" : ""}
      </small>
      {choose("Subject", subjects, subject, S)}
      {subject === "Other" && (
        <label>
          Subject name
          <input
            required
            value={extra}
            maxLength={55}
            onChange={(e) => X(e.target.value)}
          />
        </label>
      )}
      {exam && (
        <label>
          Test topic · optional
          <input
            placeholder="e.g. Linear equations"
            maxLength={65}
            value={title}
            onChange={(e) => T(e.target.value)}
          />
        </label>
      )}
      {!exam && (
        <>
          <div className="actions">
            {presets.map((x) => (
              <button key={x} type="button" onClick={() => N(x + " ")}>
                {x}
              </button>
            ))}
          </div>
          <label>
            Assignment
            <textarea
              required
              rows={3}
              maxLength={420}
              placeholder="Exercise 3.2, questions 1–6"
              value={note}
              onChange={(e) => N(e.target.value)}
            />
          </label>
        </>
      )}
      <div className="pair">
        <label>
          {exam ? "Test date" : "Due date"}
          <input
            type="date"
            required
            value={day}
            max={exam ? now : undefined}
            min={!exam ? now : undefined}
            onChange={(e) => D(e.target.value)}
          />
        </label>
        {exam && (
          <label>
            Out of
            <input
              type="number"
              min={1}
              max={10000}
              required
              value={max}
              onChange={(e) => M(e.target.value)}
            />
          </label>
        )}
      </div>
      {exam && (
        <>
          <small>
            Enter marks in order. Press Enter to move down or mark a student
            absent.
          </small>
          {list.map((s, i) => (
            <div className="score" key={s.id}>
              <b>
                {s.name}
                <small>{s.id}</small>
              </b>
              <input
                aria-label={"Marks for " + s.name}
                data-score={i}
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                max={max}
                required
                disabled={scores[s.id] === "A"}
                value={scores[s.id] === "A" ? "" : (scores[s.id] ?? "")}
                onChange={(e) => R({ ...scores, [s.id]: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.target.form
                      .querySelectorAll("[data-score]:enabled")
                      [
                        Array.from(
                          e.target.form.querySelectorAll(
                            "[data-score]:enabled",
                          ),
                        ).indexOf(e.target) + 1
                      ]?.focus();
                  }
                }}
              />
              <button
                type="button"
                className={scores[s.id] === "A" ? "A" : ""}
                onClick={() =>
                  R({ ...scores, [s.id]: scores[s.id] === "A" ? "" : "A" })
                }
              >
                Absent
              </button>
            </div>
          ))}
          <small>
            {summary.count} graded · {summary.absent} absent · Average{" "}
            {summary.avg ?? "—"}%
          </small>
        </>
      )}
      {!list.length ? (
        <p>
          There are no students in this group. Set standard and board in
          Students.
        </p>
      ) : (
        <details>
          <summary>Review {list.length} recipients</summary>
          {list.map((s) => (
            <small key={s.id}>
              {s.name} · {s.id} · {s.optIn ? "Opted in" : "Manual only"}
            </small>
          ))}
        </details>
      )}
      <div className="dock">
        <small>
          {connected
              ? "Only opted-in parents receive WhatsApp updates."
              : "WhatsApp offline · Share images manually after saving."}
        </small>
        <button
          disabled={
            busy ||
            !list.length ||
            (exam && Object.keys(subset).length !== list.length)
          }
          className="primary"
        >
          {busy
            ? "Saving…"
            : (exam ? "Save results" : "Assign homework") +
              (connected && ready ? " & send to " + ready : "")}
        </button>
      </div>
    </form>
  );
}
export function Academic({
  students,
  tests,
  hw,
  show,
  connected,
  table,
  btn,
  del,
}) {
  const unassigned = students.filter(
    (s) => !s.end && (!s.grade || !s.board),
  ).length;
  return (
    <>
      {!!unassigned && (
        <section>
          {unassigned} students need a standard and board. Edit their profiles
          before assigning work.
        </section>
      )}
      <section>
        <div className="row">
          <h2>Homework</h2>
          {btn("Assign homework", () => show("Homework"), BookOpen, "primary")}
        </div>
        {table(
          ["Assignment", "Group", "Due", "Students", "", ""],
          hw
            .slice()
            .reverse()
            .map((e) => [
              <b>
                {e.name}
                <small className="wrap">{e.note}</small>
              </b>,
              e.batch,
              fmt(e.date),
              e.ids?.length ?? "—",
              e.ids
                ? btn("Messages", () => show("Messages", e), null, "link")
                : "Previous record",
              del("Homework",e),
            ]),
        )}
      </section>
      <section>
        <div className="row">
          <h2>Test reports</h2>
          {btn("Record test", () => show("Exam"), ClipboardCheck, "primary")}
        </div>
        {table(
          ["Test", "Group", "Date", "Average", "Highest", "Absent", "", ""],
          tests
            .slice()
            .reverse()
            .map((e) => {
              let v = results(e.scores, e.max);
              return [
                e.name,
                e.batch,
                fmt(e.date),
                v.count ? v.avg + "%" : "—",
                v.count ? v.high + "/" + e.max : "—",
                v.absent,
                btn("View report", () => show("Messages", e), null, "link"),
                del("Exam",e),
              ];
            }),
        )}
      </section>
      <section>
        <h2>Student progress</h2>
        {table(
          ["Student", "Group", "Tests taken", "Average", "Latest", "Change"],
          students.map((s) => {
            const marks = tests
                .filter((t) => t.scores[s.id] != null && t.scores[s.id] !== "A")
                .sort((a, b) => a.date.localeCompare(b.date))
                .map((t) => (100 * t.scores[s.id]) / t.max),
              n = marks.length,
              delta = n > 1 ? Math.round(marks[n - 1] - marks[n - 2]) : 0;
            return [
              btn(s.name, () => show("Profile", s), null, "link"),
              groupName(s),
              n,
              n ? Math.round(marks.reduce((a, b) => a + b, 0) / n) + "%" : "—",
              n ? Math.round(marks[n - 1]) + "%" : "—",
              n > 1 ? (delta > 0 ? "+" : "") + delta + " pts" : "—",
            ];
          }),
        )}
      </section>
      <section>
        <h2>Parent communication</h2>
        <p>
          {connected
              ? "WhatsApp connected to the sending service. Review each group before saving."
              : "WhatsApp is disconnected. Individual test images are available after saving; homework drafts can be opened manually. Nothing sends automatically until setup is complete."}
        </p>
        <details>
          <summary>WhatsApp setup</summary>
          <p>
            Automatic delivery is paused. When the API is integrated, image templates will require a media header. Existing text templates are shown for reference.
          </p>
          <p>
            lakshya_homework
            <br />
            {
              "Lakshya homework for {{1}} in {{2}}. Subject: {{3}}. Assignment: {{4}}. Due: {{5}}. Please complete it on time."
            }
          </p>
          <p>
            lakshya_result · future image template
            <br />
            {
              "Lakshya report for {{1}} in {{2}}. Test: {{3}}. Date: {{4}}. Result: {{5}}. Group average: {{6}}. Please review together."
            }
          </p>
          <p>
            lakshya_absent
            <br />
            {
              "Lakshya attendance update. {{1}} was marked absent on {{2}}. Please contact us if this is incorrect."
            }
          </p>
          <p>
            lakshya_monthly · future image template
            <br />
            {
              "Lakshya attendance for {{1}} in {{2}}. Present on {{3}} of {{4}} recorded days. See the attached register."
            }
          </p>
          <small>
            Enable opt-in on each student profile with permission from the
            parent. Earlier drafts are never sent automatically.
          </small>
        </details>
      </section>
    </>
  );
}
export function Messages({ event: e, students, show }) {
  const exam = e.kind === "Exam",
    v = exam ? results(e.scores, e.max) : null;
  return (
    <>
      <h2>{e.name}</h2>
      <p>
        {e.batch} · {fmt(e.date)}
      </p>
      {exam && (
        <div className="hint">
          {v.count} graded · {v.absent} absent · Average{" "}
          {v.count ? v.avg + "%" : "—"} · Highest {v.high ?? "—"}/{e.max}
        </div>
      )}
      {!exam && <p>{e.note}</p>}
      {(e.ids || Object.keys(e.scores)).map((id) => {
        let s = students.find((x) => x.id === id);
        if (!s) return null;
        let parts = notice({ ...e, summary: v }, id),
          msg =
            "Lakshya · " +
            s.name +
            " · " +
            e.batch +
            "\n" +
            (exam
              ? parts[0] +
                " · " +
                parts[1] +
                "\nResult: " +
                parts[2] +
                " · Group average: " +
                parts[3]
              : parts[0] + " homework: " + parts[1] + "\nDue: " + parts[2]),
          status = e.delivery?.[id] || "Draft";
        return (
          <div key={id} className="line">
            <div>
              <b>{s.name}</b>
              <small>
                {exam ? parts[2] + " · " : ""}
                {status}
              </small>
            </div>
            {exam&&<button type="button" className="primary" onClick={()=>show("Test image",{event:e,student:s})}>Report image</button>}
            {!exam && s.phone && status !== "Accepted" && (
              <a
                rel="noreferrer"
                target="_blank"
                href={
                  "https://wa.me/91" +
                  s.phone +
                  "?text=" +
                  encodeURIComponent(msg)
                }
              >
                WhatsApp draft
              </a>
            )}
          </div>
        );
      })}
      <p>
        Accepted means WhatsApp received the request. Delivery to the phone is
        unconfirmed.
      </p>
    </>
  );
}
