"use client";
import { useEffect, useRef, useState } from "react";
import { X, Search, UserRound, IndianRupee, ReceiptText, MessageCircle, CalendarCheck } from "lucide-react";
import { money, fmt } from "../data";
import { groupName } from "../cycles";

export default function GlobalSearch({ students, fees, onClose, onStudent360, onCollectFee, onReceipt, onAttendance }) {
  const [q, setQ] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const term = q.trim().toLowerCase();
  const studentHits = term
    ? students
        .filter((s) =>
          [s.name, s.id, s.parent, s.phone, s.batch, s.school, groupName(s)]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(term),
        )
        .slice(0, 12)
    : students.filter((s) => !s.end).slice(0, 6);

  const receiptHits = term
    ? fees
        .filter((f) => {
          const recNo = `rec-${String(f.seq).padStart(6, "0")}`;
          return (
            recNo.includes(term) ||
            String(f.seq) === term ||
            String(f.name || "").toLowerCase().includes(term)
          );
        })
        .slice(-6)
        .reverse()
    : [];

  return (
    <div className="overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="searchModal" role="dialog" aria-label="Global search">
        <div className="row">
          <h2><Search style={{ width: 18, height: 18, verticalAlign: -3, marginRight: 6 }} />Global search</h2>
          <button type="button" className="link" onClick={onClose}><X /> Close</button>
        </div>
        <input
          ref={inputRef}
          className="search-input-big"
          type="search"
          placeholder="Search student name, ID, parent, phone, class, or REC-000001…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <h3>{term ? `Students (${studentHits.length})` : "Quick access · Active students"}</h3>
        <div className="card-list">
          {studentHits.map((s) => {
            const digits = String(s.phone || "").replace(/\D/g, "");
            const wa = /^[6-9]\d{9}$/.test(digits) ? "91" + digits : /^91[6-9]\d{9}$/.test(digits) ? digits : "";
            return (
              <div className="search-hit" key={s.id}>
                <button
                  type="button"
                  className="person"
                  onClick={() => {
                    onClose();
                    onStudent360(s);
                  }}
                >
                  <i className={"i" + (Number(s.id.slice(2)) % 4)}>
                    {s.name.split(" ").map((x) => x[0]).join("").slice(0, 2)}
                  </i>
                  <span>
                    {s.name}
                    <small>{s.id} · {groupName(s)}{s.phone ? ` · ${s.phone}` : ""}</small>
                  </span>
                </button>
                <div className="actions">
                  <button type="button" onClick={() => { onClose(); onStudent360(s); }} title="Student 360">
                    <UserRound />
                  </button>
                  {!s.end && (
                    <button type="button" onClick={() => { onClose(); onCollectFee(s); }} title="Collect fee">
                      <IndianRupee />
                    </button>
                  )}
                  <button type="button" onClick={() => { onClose(); onAttendance(s.batch); }} title="Attendance">
                    <CalendarCheck />
                  </button>
                  {wa && (
                    <a href={`https://wa.me/${wa}`} target="_blank" rel="noreferrer" title="WhatsApp parent">
                      <MessageCircle />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
          {!studentHits.length && <p className="empty">No matching students found.</p>}
        </div>

        {receiptHits.length > 0 && (
          <>
            <h3>Receipts ({receiptHits.length})</h3>
            <div className="card-list">
              {receiptHits.map((f) => (
                <div className="search-hit" key={f.seq}>
                  <div>
                    <b>REC-{String(f.seq).padStart(6, "0")} · {f.name}</b>
                    <small>{fmt(f.date)} · {f.mode} · {money(f.amount)}{f.voided ? " · VOID" : ""}</small>
                  </div>
                  <button
                    type="button"
                    className="primary"
                    onClick={() => {
                      onClose();
                      onReceipt(f);
                    }}
                  >
                    <ReceiptText /> Open receipt
                  </button>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
