"use client";
import { useState } from "react";
import { money, fmt, PAYMENT_MODES } from "./data";
import { cycle, addMonth, bills } from "./cycles";
import { plan, periodPaid, paidThrough } from "./payment-plan";
import ReportImage from "./ReportImage";

export function Receipt({ e, s, fees, settings, del }) {
  const student = s || { id: e.student, name: e.name, batch: e.group };
  let info = e.info || {};
  if (s?.reference && !s.reviewed) info = { ...info, till: "", unverified: true };
  if (s?.join && !e.allocations) {
    info = {
      ...cycle(s, e.period),
      balance: Math.max(0, s.fee - periodPaid(s, fees.filter((f) => f.seq <= e.seq), e.period)),
    };
    info.till = paidThrough(s, fees.filter((f) => f.seq <= e.seq));
  }
  return (
    <ReportImage type="fee" data={{ event: e, info }} student={student} brand="Lakshya" settings={settings}>
      {!e.voided && del && del("Payment", e)}
    </ReportImage>
  );
}

export function Payment({ students, initial, valid, now, save, busy }) {
  const [id, I] = useState(initial?.id || students.find((x) => !x.end)?.id || "");
  const [pick, M] = useState(initial?.cycleMonth || "");
  const [count, C] = useState(1);
  const [custom, U] = useState("");
  const [discount, setDiscount] = useState(0);
  const [note, setNote] = useState("");
  const [received, D] = useState(now);
  const [confirmDup, setConfirmDup] = useState(false);

  const s = students.find((v) => v.id === id);
  const eligible = s?.join && Number(s.fee) > 0;
  let first = s?.join?.slice(0, 7);
  let start = now.slice(0, 7);
  if (eligible) {
    if (!s.reference || s.reviewed) {
      start = bills(s, now.slice(0, 7), valid, now).find((v) => v.balance > 0)?.period || start;
    }
    if (start < first) start = first;
    for (let i = 0; i < 120 && periodPaid(s, valid, start) >= Number(s.fee); i++) start = addMonth(start);
  }

  const m = pick || start;
  const p = eligible ? plan(s, valid, m, count, custom === "" ? null : custom, Number(discount || 0)) : null;

  const likelyDuplicate =
    p?.valid &&
    valid.find(
      (f) =>
        !f.voided &&
        f.student === id &&
        f.date === received &&
        Number(f.amount) === p.received &&
        f.period === m,
    );

  function submit(e) {
    e.preventDefault();
    if (!p?.valid) return;
    if (likelyDuplicate && !confirmDup) return;
    const data = Object.fromEntries(new FormData(e.currentTarget));
    save(
      {
        kind: "Payment",
        student: id,
        period: m,
        count,
        amount: p.received,
        discount: Number(discount || 0),
        note: note.trim(),
        mode: data.mode,
        date: received,
        brand: "Lakshya",
      },
      undefined,
      likelyDuplicate && confirmDup ? { allowDuplicate: true } : undefined,
    );
  }

  return (
    <form onSubmit={submit}>
      <label>
        Student
        <select
          value={id}
          onChange={(e) => {
            I(e.target.value);
            M("");
            C(1);
            U("");
            setDiscount(0);
            setConfirmDup(false);
          }}
        >
          {students
            .filter((x) => !x.end || x.id === id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} · {x.id} ({money(x.fee)}/mo)
              </option>
            ))}
        </select>
      </label>

      {s?.reference && !s.reviewed && (
        <div className="hint">
          Imported reference — confirm the starting cycle before collecting.
          {s.referencePaidTill && <> Sheet paid till: {fmt(s.referencePaidTill)}.</>}
        </div>
      )}

      {!eligible ? (
        <div className="hint">
          Add the student’s joining date and monthly fee in Students → Edit before collecting payment.
        </div>
      ) : (
        <>
          <label>
            First fee cycle (joining-date anchored)
            <input
              type="month"
              min={first}
              max="2100-12"
              value={m}
              required
              onChange={(e) => {
                if (e.target.value) {
                  M(e.target.value);
                  U("");
                  setConfirmDup(false);
                }
              }}
            />
          </label>

          <div className="fee-slider">
            <div className="row">
              <b>Duration</b>
              <strong>{count} {count === 1 ? "month" : "months"}</strong>
            </div>
            <div className="range-row">
              <button type="button" onClick={() => { C(Math.max(1, count - 1)); U(""); }} disabled={count === 1}>−</button>
              <input
                aria-label="Number of fee months"
                type="range"
                min="1"
                max="12"
                step="1"
                value={count}
                onChange={(e) => { C(+e.target.value); U(""); }}
              />
              <button type="button" onClick={() => { C(Math.min(12, count + 1)); U(""); }} disabled={count === 12}>+</button>
            </div>
            <div className="row"><small>1 month</small><small>12 months</small></div>
          </div>

          {p && (
            <div className="hint">
              <b>{fmt(cycle(s, m).start)} – {fmt(cycle(s, addMonth(m, count - 1)).end)}</b>
              <br />
              Monthly fee: {money(s.fee)} · Cycle balance: {money(p.expected)}
              {p.discount > 0 && <> · After discount: <b>{money(p.netExpected)}</b></>}
            </div>
          )}

          <div className="pair">
            <label>
              Amount received (₹)
              <input
                type="number"
                min="1"
                max="10000000"
                step="1"
                value={custom === "" ? (p?.netExpected ?? "") : custom}
                onChange={(e) => { U(e.target.value); setConfirmDup(false); }}
                required
              />
            </label>
            <label>
              Discount / Concession (₹)
              <input
                type="number"
                min="0"
                max={p?.expected || 0}
                step="1"
                value={discount}
                onChange={(e) => { setDiscount(e.target.value); U(""); }}
              />
            </label>
          </div>

          {custom !== "" && p && (
            <button type="button" onClick={() => U("")}>
              Reset to calculated amount · {money(p.netExpected)}
            </button>
          )}

          {p?.allocations.length > 0 && (
            <div className="fee-allocation">
              <b>Payment allocation</b>
              {p.allocations.map((a) => (
                <div className="row" key={a.period}>
                  <small>{fmt(cycle(s, a.period).start)} – {fmt(cycle(s, a.period).end)}</small>
                  <b>
                    {money(a.amount)}
                    {a.discount > 0 && <small style={{ display: "inline", marginLeft: 6 }}>+{money(a.discount)} disc</small>}
                  </b>
                </div>
              ))}
              <div className="row">
                <span>Selected balance remaining</span>
                <b>{money(p.remaining)}</b>
              </div>
              {p.advanceAmount > 0 && (
                <div className="row">
                  <span>Advance applied ahead</span>
                  <b style={{ color: "#ffe4ac" }}>{money(p.advanceAmount)}</b>
                </div>
              )}
            </div>
          )}

          {p && !p.valid && (
            <p className="error">Choose a valid fee period, discount (&le; balance), and allocatable positive amount.</p>
          )}

          <div className="pair">
            <label>
              Payment method
              <select name="mode" defaultValue="UPI">
                {PAYMENT_MODES.map((mode) => <option key={mode}>{mode}</option>)}
              </select>
            </label>
            <label>
              Received on
              <input required type="date" max={now} value={received} onChange={(e) => { D(e.target.value); setConfirmDup(false); }} />
            </label>
          </div>

          <label>
            Note / reference (optional)
            <input
              maxLength={240}
              placeholder="e.g. UPI ref, partial note, sibling concession"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          {likelyDuplicate && (
            <div className="hint" style={{ borderColor: "#e06d8c" }}>
              <b>Duplicate payment check:</b> REC-{String(likelyDuplicate.seq).padStart(6, "0")} already recorded {money(likelyDuplicate.amount)} for {s.name} on {fmt(received)}.
              <label className="opt" style={{ marginTop: 8 }}>
                <input type="checkbox" checked={confirmDup} onChange={(e) => setConfirmDup(e.target.checked)} />
                Yes, record this as an intentional separate payment
              </label>
            </div>
          )}

          <button
            className="primary"
            disabled={!p?.valid || busy || (Boolean(likelyDuplicate) && !confirmDup)}
          >
            {busy ? "Saving…" : `Record ${money(p?.received || 0)} & create receipt`}
          </button>
        </>
      )}
    </form>
  );
}
