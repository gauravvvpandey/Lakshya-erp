"use client";
import { useEffect, useState } from "react";
import { Download, Pencil, Trash2, ArrowUpRight, GraduationCap } from "lucide-react";
import { money, fmt } from "../data";
import { boards, grades, groupName } from "../cycles";

const FILTER_KEY = "lakshya_student_filters_v2";

export default function StudentsView({
  students,
  batches,
  validFees,
  isOwner,
  deletedCount,
  show,
  exportCsv,
  profile,
}) {
  const [q, setQ] = useState("");
  const [grade, setGrade] = useState("");
  const [board, setBoard] = useState("");
  const [batch, setBatch] = useState("");
  const [status, setStatus] = useState("active");

  // Remember frequently used filters safely in localStorage.
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FILTER_KEY) || "null");
      if (saved) {
        if (saved.grade) setGrade(saved.grade);
        if (saved.board) setBoard(saved.board);
        if (saved.batch) setBatch(saved.batch);
        if (saved.status) setStatus(saved.status);
      }
    } catch {}
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(FILTER_KEY, JSON.stringify({ grade, board, batch, status }));
    } catch {}
  }, [grade, board, batch, status]);

  const filtered = students
    .filter((s) => {
      if (status === "active" && s.end) return false;
      if (status === "inactive" && !s.end) return false;
      if (status === "review" && !(s.reference && !s.reviewed)) return false;
      if (grade && s.grade !== grade) return false;
      if (board && s.board !== board) return false;
      if (batch && s.batch !== batch) return false;
      if (!q.trim()) return true;
      return [s.name, s.id, s.parent, s.phone, s.batch, s.school, groupName(s)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase());
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <section>
      <div className="filter-bar">
        <input
          type="search"
          placeholder="Search name, ID, parent, phone, school…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select value={grade} onChange={(e) => setGrade(e.target.value)} aria-label="Filter by class">
          <option value="">All classes</option>
          {grades.map((g) => <option key={g} value={g}>Class {g}</option>)}
        </select>
        <select value={board} onChange={(e) => setBoard(e.target.value)} aria-label="Filter by board">
          <option value="">All boards</option>
          {boards.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        <select value={batch} onChange={(e) => setBatch(e.target.value)} aria-label="Filter by batch">
          <option value="">All batches</option>
          {batches.map((b) => <option key={b.name} value={b.name}>{b.name}</option>)}
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="active">Active ({students.filter((s) => !s.end).length})</option>
          <option value="all">All ({students.length})</option>
          <option value="inactive">Inactive / Graduated</option>
          <option value="review">Review needed</option>
        </select>
      </div>

      <div className="row" style={{ marginBottom: 10 }}>
        <small>Showing {filtered.length} of {students.length} students</small>
        <div className="actions">
          {isOwner && (
            <button type="button" onClick={() => show("Deleted students")}>
              <Trash2 /> Archive ({deletedCount})
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportCsv("lakshya-students", [
                ["ID", "Name", "Parent", "Phone", "School", "Batch", "Class", "Board", "Fee", "Joined", "Left", "Status"],
                ...filtered.map((s) => [
                  s.id, s.name, s.parent, s.phone, s.school || "", s.batch, s.grade, s.board, s.fee, s.join, s.end, s.status || (s.end ? "Inactive" : "Active"),
                ]),
              ])
            }
          >
            <Download /> Export CSV
          </button>
        </div>
      </div>

      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Student</th>
              <th>Class &amp; Batch</th>
              <th>Joined</th>
              <th>Parent Phone</th>
              <th>Monthly Fee</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((s) => (
              <tr key={s.id}>
                <td>{profile(s)}</td>
                <td>
                  {groupName(s)}
                  <small>{s.batch || "Unassigned"}</small>
                </td>
                <td>{s.join ? fmt(s.join) : "Not recorded"}</td>
                <td>{s.phone || "—"}</td>
                <td>{money(s.fee)}</td>
                <td>
                  {s.end ? (
                    <span className="badge muted">{s.status || "Inactive"}</span>
                  ) : s.reference && !s.reviewed ? (
                    <span className="badge warn">Review needed</span>
                  ) : (
                    <span className="badge ok">Active</span>
                  )}
                </td>
                <td>
                  <div className="actions">
                    <button type="button" className="link" onClick={() => show("Profile", s)}>
                      <ArrowUpRight /> 360
                    </button>
                    <button type="button" className="link" onClick={() => show("Student", s)}>
                      <Pencil /> Edit
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!filtered.length && <p className="empty">No students match the selected filters.</p>}
      </div>
    </section>
  );
}
