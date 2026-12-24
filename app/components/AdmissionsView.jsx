"use client";
import { useEffect, useState } from "react";
import { UserPlus, MessageCircle, ArrowRight, CheckCircle2, Trash2 } from "lucide-react";
import { money, fmt, ENQUIRY_STAGES, nextPrefixedId } from "../data";
import { boards, grades } from "../cycles";

const SOURCES = ["Walk-in", "Parent referral", "WhatsApp", "Pamphlet", "School friend", "Google", "Other"];

export default function AdmissionsView({
  enquiries,
  students,
  initialStage = "",
  now,
  busy,
  save,
  onConvertToStudent,
}) {
  const [stageFilter, setStageFilter] = useState(initialStage);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    setStageFilter(initialStage || "");
  }, [initialStage]);

  const openCount = enquiries.filter((e) => !["Admission confirmed", "Not interested"].includes(e.stage)).length;
  const dueFollowUps = enquiries.filter(
    (e) => !["Admission confirmed", "Not interested"].includes(e.stage) && e.followUpDate && e.followUpDate <= now,
  ).length;
  const confirmed = enquiries.filter((e) => e.stage === "Admission confirmed").length;
  const filtered = enquiries.filter((e) => !stageFilter || e.stage === stageFilter);

  function submitEnquiry(e) {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    save({
      kind: "Enquiry",
      id: editing?.id || nextPrefixedId("ENQ", enquiries),
      name: d.name.trim(),
      parent: d.parent.trim(),
      phone: d.phone.replace(/\D/g, ""),
      grade: d.grade,
      board: d.board,
      school: d.school.trim(),
      enquiryDate: d.enquiryDate || now,
      source: d.source,
      proposedFee: Number(d.proposedFee || 0),
      followUpDate: d.followUpDate,
      stage: d.stage,
      notes: d.notes.trim(),
      convertedStudentId: editing?.convertedStudentId || "",
    });
    setShowForm(false);
    setEditing(null);
  }

  function convert(enq) {
    const dup = students.find(
      (s) =>
        s.name.toLowerCase() === enq.name.toLowerCase() ||
        (enq.phone && s.phone && s.phone.slice(-10) === enq.phone.slice(-10)),
    );
    if (dup && !confirm(`A similar student (${dup.name} · ${dup.id}) already exists. Open admission form anyway?`)) {
      return;
    }
    onConvertToStudent(enq);
  }

  return (
    <>
      <div className="kpi-grid compact">
        <div className="kpi-card hero">
          <i><UserPlus /></i>
          <div><small>Open enquiries</small><strong>{openCount}</strong><span className="sub">{enquiries.length} total recorded</span></div>
        </div>
        <div className="kpi-card">
          <i><MessageCircle /></i>
          <div><small>Follow-ups due</small><strong>{dueFollowUps}</strong><span className="sub">Today or overdue</span></div>
        </div>
        <div className="kpi-card">
          <i><CheckCircle2 /></i>
          <div><small>Confirmed admissions</small><strong>{confirmed}</strong><span className="sub">Ready for conversion</span></div>
        </div>
      </div>

      <section>
        <div className="row" style={{ marginBottom: 14 }}>
          <h2>Admissions pipeline</h2>
          <button type="button" className="primary" onClick={() => { setEditing(null); setShowForm(!showForm); }}>
            <UserPlus /> {showForm ? "Close form" : "New enquiry"}
          </button>
        </div>

        {showForm && (
          <form onSubmit={submitEnquiry} className="item-card" style={{ marginBottom: 16 }}>
            <div className="pair">
              <label>Student name<input required name="name" defaultValue={editing?.name || ""} /></label>
              <label>Parent name<input name="parent" defaultValue={editing?.parent || ""} /></label>
            </div>
            <div className="three-col">
              <label>Phone<input name="phone" type="tel" defaultValue={editing?.phone || ""} placeholder="10-digit mobile" /></label>
              <label>Class<select name="grade" defaultValue={editing?.grade || "10"}>{grades.map((g) => <option key={g} value={g}>Class {g}</option>)}</select></label>
              <label>Board<select name="board" defaultValue={editing?.board || "CBSE"}>{boards.map((b) => <option key={b}>{b}</option>)}</select></label>
            </div>
            <div className="three-col">
              <label>School<input name="school" defaultValue={editing?.school || ""} /></label>
              <label>Source<select name="source" defaultValue={editing?.source || "Walk-in"}>{SOURCES.map((s) => <option key={s}>{s}</option>)}</select></label>
              <label>Proposed fee (₹)<input name="proposedFee" type="number" min="0" defaultValue={editing?.proposedFee || 1200} /></label>
            </div>
            <div className="three-col">
              <label>Enquiry date<input name="enquiryDate" type="date" defaultValue={editing?.enquiryDate || now} /></label>
              <label>Follow-up date<input name="followUpDate" type="date" defaultValue={editing?.followUpDate || now} /></label>
              <label>Stage<select name="stage" defaultValue={editing?.stage || "New enquiry"}>{ENQUIRY_STAGES.map((st) => <option key={st}>{st}</option>)}</select></label>
            </div>
            <label>Notes<textarea name="notes" rows={2} defaultValue={editing?.notes || ""} /></label>
            <div className="actions">
              <button type="button" onClick={() => { setShowForm(false); setEditing(null); }}>Cancel</button>
              <button type="submit" className="primary" disabled={busy}>Save enquiry</button>
            </div>
          </form>
        )}

        <div className="pipeline-summary">
          <button type="button" className={`stage-chip ${stageFilter === "" ? "active" : ""}`} onClick={() => setStageFilter("")}>
            All <b>{enquiries.length}</b>
          </button>
          {ENQUIRY_STAGES.map((st) => {
            const cnt = enquiries.filter((e) => e.stage === st).length;
            return (
              <button key={st} type="button" className={`stage-chip ${stageFilter === st ? "active" : ""}`} onClick={() => setStageFilter(st)}>
                {st} <b>{cnt}</b>
              </button>
            );
          })}
        </div>

        <div className="card-list">
          {filtered.map((enq) => {
            const digits = String(enq.phone || "").replace(/\D/g, "");
            const wa = /^[6-9]\d{9}$/.test(digits) ? "91" + digits : /^91[6-9]\d{9}$/.test(digits) ? digits : "";
            return (
              <div className="item-card" key={enq.id}>
                <div className="row">
                  <div>
                    <b>{enq.name}</b>{" "}
                    <span className={`badge ${enq.stage === "Admission confirmed" ? "ok" : enq.stage === "Not interested" ? "muted" : "gold"}`}>
                      {enq.stage}
                    </span>
                    <small>
                      Class {enq.grade} · {enq.board} · {enq.school || "School N/A"} · Proposed {money(enq.proposedFee)}/mo
                    </small>
                    <small>
                      Parent: {enq.parent || "—"} {enq.phone ? `· ${enq.phone}` : ""} · Source: {enq.source} · Follow-up: {enq.followUpDate ? fmt(enq.followUpDate) : "—"}
                    </small>
                    {enq.notes && <small style={{ color: "#f8eee0", marginTop: 4 }}>{enq.notes}</small>}
                  </div>
                  <div className="actions">
                    <select
                      aria-label={`Stage for ${enq.name}`}
                      value={enq.stage}
                      disabled={busy}
                      onChange={(e) => save({ ...enq, kind: "Enquiry", stage: e.target.value })}
                    >
                      {ENQUIRY_STAGES.map((st) => <option key={st}>{st}</option>)}
                    </select>
                    {wa && (
                      <a
                        href={`https://wa.me/${wa}?text=${encodeURIComponent(`Namaste ${enq.parent || ""}, thank you for inquiring at Lakshya Educational Hub for ${enq.name} (Class ${enq.grade}). Please let us know a good time to confirm batch details.`)}`}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <MessageCircle />
                      </a>
                    )}
                    {!enq.convertedStudentId ? (
                      <button type="button" className="primary" onClick={() => convert(enq)}>
                        <ArrowRight /> Convert
                      </button>
                    ) : (
                      <span className="badge ok">Enrolled {enq.convertedStudentId}</span>
                    )}
                    <button type="button" onClick={() => { setEditing(enq); setShowForm(true); }}>Edit</button>
                    <button
                      type="button"
                      className="danger-link"
                      disabled={busy}
                      onClick={() => confirm(`Delete enquiry for ${enq.name}?`) && save({ kind: "Enquiry", id: enq.id, deleted: true })}
                    >
                      <Trash2 />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
          {!filtered.length && <p className="empty">No enquiries in this stage.</p>}
        </div>
      </section>
    </>
  );
}
