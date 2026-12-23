"use client";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Layers,
  Wallet,
  ReceiptText,
  GraduationCap,
  ChartColumn,
  Menu,
  X,
  Plus,
  Check,
  Download,
  CalendarDays,
  Clock,
  CircleHelp,
  BookOpen,
  History,
  IndianRupee,
  ClipboardCheck,
  MessageCircle,
  School,
  ArrowUpRight,
  BookMarked,
  Trash2,
  RotateCcw,
  Pencil,
} from "lucide-react";
import { today, money, fmt, months, derive, nextStudentId, studentVisibilityEvent } from "./data";
import { Academic, Composer, Messages } from "./academic";
import { Receipt, Payment } from "./receipt";
import {
  attendance,
  boards,
  grades,
  groupName,
  bills,
  cycle,
  addMonth,
} from "./cycles";
import { getLog } from "./monthly";
import ReportImage from "./ReportImage";
import DailyAttendanceReport, {AbsenceMessages} from "./DailyAttendanceReport";
import { results } from "./cycles";
import { periodPaid } from "./payment-plan";
const defaultFees={"1":500,"2":500,"3":500,"4":500,"5":500,"6":500,"7":700,"8":800,"9":900,"10":1200};
const nav = {
  Dashboard: LayoutDashboard,
  Students: Users,
  Batches: Layers,
  Attendance: CalendarCheck,
  Fees: Wallet,
  Expenses: ReceiptText,
  Academics: GraduationCap,
  Reports: ChartColumn,
  Activity: History,
};
function btn(label, click, Icon, cls = "") {
  return (
    <button type="button" className={cls} onClick={click}>
      {Icon && <Icon />}
      {label}
    </button>
  );
}
function field(label, name, value = "", type = "text", options = {}) {
  return (
    <label>
      {label}
      <input
        required
        name={name}
        defaultValue={value}
        type={type}
        {...options}
      />
    </label>
  );
}
function pick(label, name, values, initial) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue={initial}>
        {values.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
}
function table(labels, rows) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {labels.map((k) => (
              <th key={k}>{k}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, k) => (
                <td key={k}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No records to show yet.</p>}
    </div>
  );
}
function stats(items) {
  return (
    <div className="stats">
      {items.map(([label, value, Icon], i) => (
        <article key={label}>
          <i className={"i" + i}>
            <Icon />
          </i>
          <div>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        </article>
      ))}
    </div>
  );
}
function download(name, content) {
  let url = URL.createObjectURL(
      new Blob([content], { type: "text/plain;charset=utf-8" }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function csv(name, rows) {
  download(
    name + ".csv",
    "\ufeff" +
      rows
        .map((r) =>
          r
            .map(
              (v) =>
                '"' +
                String(v ?? "")
                  .replace(/^([=+@\-\t\r])/, "'$1")
                  .replaceAll('"', '""') +
                '"',
            )
            .join(","),
        )
        .join("\r\n"),
  );
}
function ratio(p, n) {
  return n ? Math.round((100 * p) / n) + "%" : "—";
}
const total = (a) => a.reduce((v, e) => v + Number(e.amount), 0);
import Access from "./login";
import {LogOut,KeyRound} from "lucide-react";
export default function Page(){
 return <Access>{(admin,manage,logout)=><Workspace {...{admin,manage,logout}}/>}</Access>
}
function Workspace({admin,manage,logout}) {
  const [delivery, Y] = useState([]);
  useEffect(() => {
    fetch("/api/monthly")
      .then((r) => (r.ok ? r.json() : []))
      .then(Y)
      .catch(() => Y([]));
  }, []);
  const connected = false; // Other WhatsApp delivery features remain disconnected.
  const [attendanceConnected,setAttendanceConnected] = useState(false);
  const pendingSave=useRef(null),saving=useRef(false);
  const [live, L] = useState(null),
    [page, P] = useState("Dashboard"),
    [menu, M] = useState(false),
    [modal, O] = useState(null),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [toast, N] = useState(""),
    [query, Q] = useState(""),
    [batch, A] = useState(""),
    [date, F] = useState(""),
    [month, H] = useState(""),
    [draft, R] = useState(null),
    [filter, G] = useState(false),
    [selected, S] = useState(""),
    [auditOnly, setAuditOnly] = useState(false);
  useEffect(() => {
    F(today());
    H(today().slice(0, 7));

    fetch("/api", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw Error();
        setAttendanceConnected(r.headers.get("X-Messaging")==="ready");
        return r.json();
      })
      .then((x) => {
        L(x);

      })
      .catch(() => E("Live records unavailable. Reload to retry."));
  }, []);
  useEffect(() => {
    if (toast) {
      let t = setTimeout(() => N(""), 3000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  if (!month || (!live && !error)) return <main className="splash" role="status"><span className="brandLockup" role="img" aria-label="Opening Lakshya" /></main>;
  if (!live) return <main role="alert">{error}</main>;
  const isOwner = admin.slot === 0;
  const events = live,
    { students, deletedStudents, batches, sessions, fees, expenses, tests, hw, reservedId } = derive(events),
    names = batches.map((b) => b.name),
    group = batch || names[0],
    active = students.filter((s) => !s.end),
    roster = students.filter((s) => (s.join || s.rosterFrom || "") <= date && (!s.end || s.end > date)),
    current = sessions[date],
    marks = draft ?? current?.marks ?? {},
    p = roster.filter((s) => marks[s.id] === "P").length,
    a = roster.filter((s) => marks[s.id] === "A").length,
    now = today(),
    thisMonth = now.slice(0, 7),
    period = page === "Dashboard" ? thisMonth : month;
  const valid = fees.filter((f) => !f.voided),
    income = valid.filter((f) => f.date.startsWith(period)),
    costs = expenses.filter((e) => e.date.startsWith(period)),
    paid = (id, m = period) =>
      periodPaid(students.find(s=>s.id===id)||{id},valid,m),
    billable = students.filter(
      (s) =>
        s.join && (!s.reference || s.reviewed) && s.join.slice(0, 7) <= period && (!s.end || s.end.slice(0, 7) >= period),
    );
  const byStudent = new Map();
  for (const f of valid) {
    if (!byStudent.has(f.student)) byStudent.set(f.student, []);
    byStudent.get(f.student).push(f);
  }
  const entries = ["Dashboard", "Fees", "Reports"].includes(page)
      ? students.flatMap((s) =>
          bills(s, period, byStudent.get(s.id) || [], now),
        )
      : [],
    monthBills = entries.filter((x) => x.dueDate.startsWith(period)),
    unpaid = entries.filter((x) => x.balance > 0 && x.dueDate <= now),
    pending = unpaid.reduce((v, x) => v + x.balance, 0);
  const receipts = valid.filter((f) => f.date.startsWith(period)).reverse();
  const status = (s) => sessions[now]?.marks[s.id],
    present = active.filter((s) => status(s) === "P").length,
    absent = active.filter((s) => status(s) === "A").length,
    n = active.length;
  const find = (id) => students.find((s) => s.id === id),
    show = (type, item) => {
      if (!isOwner && ["Delete student","Restore student","Deleted students","Delete record","Void"].includes(type)) return;
      E("");
      S(item?.id || "");
      O({ type, item });
    },
    student = modal?.item,
    kind = modal?.type;
  function leave() {
    return !draft || confirm("Discard unsaved attendance changes?");
  }
  function go(x, b = "") {
    if (!leave()) return;
    P(x);
    A(b);
    R(null);
    Q("");
    M(false);
    F(now);
    H(thisMonth);
    G(false);
    window.scrollTo(0, 0);
  }
  async function save(event, password) {
    if (saving.current || busy) return;
    const key=JSON.stringify(event);
    if(pendingSave.current && pendingSave.current.key!==key){
      E("The previous save has not been confirmed. Retry that same entry, or refresh and check the register before entering another record.");
      return;
    }
    saving.current=true;
    B(true);
    E("");
    try {
      const attempt=pendingSave.current||{key,seq:events.length+1,id:crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint8Array(18)),v=>v.toString(16).padStart(2,"0")).join("")};
      pendingSave.current=attempt;
      const body=JSON.stringify({event,seq:attempt.seq,mutationId:attempt.id,...(password !== undefined?{password}:{})});
      let result=null,legacy=false;
      for(let i=0;i<2;i++){
        let r;
        try {
          r=await fetch("/api",{
            method:"POST",credentials:"same-origin",cache:"no-store",
            headers:{"Content-Type":"application/json","X-Lakshya":"1"},
            body
          });
        }catch{
          if(i===0){await new Promise(resolve=>setTimeout(resolve,800));continue;}
          throw Error("Connection interrupted. The save may already have completed. Reconnect and tap Save again to safely confirm this same entry.");
        }
        const message=await r.json().catch(()=>null);
        if(r.ok&&message){
          result=message;
          legacy=message.saved!==true;
          break;
        }
        if(r.status>=500||r.status===429||!message&&r.ok){
          if(i===0){await new Promise(resolve=>setTimeout(resolve,800));continue;}
          throw Error("The server could not confirm the save. Reconnect and tap Save again to safely check this entry.");
        }
        if(r.status===409&&i===0){await new Promise(resolve=>setTimeout(resolve,500));continue;}
        pendingSave.current=null;
        if(r.status===401||r.status===403)throw Error(message?.error||"Your session has expired. Refresh, sign in and check the register before trying again.");
        throw Error(message?.error||"Save rejected. Check the details and try again.");
      }
      if(!result)throw Error("Save not confirmed. Reconnect and tap Save again.");
      let seq=result.seq||attempt.seq,e=legacy?result:result.event;
      if(Array.isArray(result.history)) L(result.history);
      else if(isOwner) L([...events,e]);
      else {
        // Only older server releases use a separate refresh.
        const response=await fetch("/api",{cache:"no-store"});
        if(!response.ok)throw Error("Saved, but the register could not refresh. Reload and check the record.");
        const refreshed=await response.json();
        L(refreshed);
        e=refreshed[seq-1]||event;
      }
      pendingSave.current=null;
      if(["Delete","Edit"].includes(event.kind) && event.entity==="Attendance") R(null);
      O(null);
      if (event.kind === "Attendance") {
        R(null);
        show("Daily attendance report", e);
        if (e.delivery)
          N(
            Object.values(e.delivery).filter((x) => x === "Accepted").length +
              " alerts accepted",
          );
      }
      if (event.kind === "Payment") show("Receipt", { ...e, seq });
      if (["Exam", "Homework"].includes(event.kind))
        show("Messages", { ...e, seq });
      N(
        (e.recordAction || event.recordAction || event.kind + " saved") +
          (event.kind === "Attendance" && attendanceConnected
              ? " · " +
                Object.values(e.delivery || {}).filter((v) => v === "Accepted")
                  .length +
                " alerts accepted"
              : ""),
      );
    } catch (err) {
      E(err.message || "Save not confirmed. Reload and check records before retrying.");
    } finally {
      saving.current=false;
      B(false);
    }
  }
  const passwordForm = (event, label, destructive=true) => <form onSubmit={e=>{
    e.preventDefault();
    const data=new FormData(e.currentTarget);
    save({...event,...(data.get("reason")?{reason:data.get("reason")}: {})},data.get("ownerPassword"));
  }}>
    {field("Owner password","ownerPassword","","password",{autoComplete:"current-password",autoFocus:true})}
    {field("Reason (optional)","reason","","text",{required:false,maxLength:500})}
    <div className="actions">
      <button type="button" disabled={busy} onClick={()=>O(null)}>Cancel</button>
      <button type="submit" className={destructive?"danger-action":"primary"} disabled={busy}>{destructive?<Trash2/>:<RotateCcw/>}{busy?"Verifying…":label}</button>
    </div>
  </form>;
  const action = (label, type) => btn(label, () => show(type), Plus, "primary"),
    addStudent = () => (names.length ? show("Student") : show("Batch")),
    monthInput = (
      <input
        aria-label="Month"
        type="month"
        value={month}
        max="2100-12"
        onChange={(e) =>
          e.target.value && e.target.value <= "2100-12" && H(e.target.value)
        }
      />
    );
  const deleteRecord = (entity, item, studentId) => {
    if (!isOwner) return;
    const target = entity==="Batch"?item.name:entity==="Attendance"?item.date:item.seq;
    const label = entity==="Payment"?"fee record":entity==="Exam"?(studentId?"test result":"test"):entity==="Attendance"?(studentId?"attendance mark":"attendance register"):entity.toLowerCase();
    show("Delete record",{entity,target,student:studentId,label,description:[item.name||item.note||item.date,studentId].filter(Boolean).join(" · "),item});
  };
  const del = (entity, item, studentId) => isOwner && btn("Delete",()=>deleteRecord(entity,item,studentId),Trash2,"danger-link");
  const edit = (entity,item,studentId) => btn("Edit",()=>show("Edit record",{entity,item,student:studentId}),Pencil,"link");
  const recordActions = (entity,item,studentId) => <div className="actions">{edit(entity,item,studentId)}{del(entity,item,studentId)}</div>;
  const profile = (s) => (
    <button className="person" onClick={() => show("Profile", s)}>
      <i className={"i" + (Number(s.id.slice(2)) % 4)}>
        {s.name
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2)}
      </i>
      <span>
        {s.name}
        <small>{s.id}{s.reference&&!s.reviewed?" · Review needed":""}</small>
      </span>
    </button>
  );
  const search = (
      <input
        placeholder="Name, ID, phone or board"
        value={query}
        onChange={(e) => Q(e.target.value)}
      />
    ),
    matches = (s) =>
      [s.name, s.id, s.phone, s.batch, groupName(s)]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase());
  const chart = months(thisMonth).map((m) => [
      m,
      total(valid.filter((f) => f.date.startsWith(m))),
    ]),
    step = Math.max(
      1000,
      Math.ceil(Math.max(...chart.map((x) => x[1])) / 40000) * 10000,
    );
  const batchTable = table(
    ["Batch", "Start time", "Students", "Attendance", "", ""],
    batches.map((b) => [
      <b>
        {b.name}
        <small>{b.subject}</small>
      </b>,
      b.time,
      active.filter((s) => s.batch === b.name).length,
      <span
        className={
          active.filter((s) => s.batch === b.name).length > 0 &&
          active.filter((s) => s.batch === b.name).every(status)
            ? "good"
            : "wait"
        }
      >
        {active.filter((s) => s.batch === b.name).length > 0 &&
        active.filter((s) => s.batch === b.name).every(status)
          ? "Recorded"
          : "Pending"}
      </span>,
      btn(
        active.filter((s) => s.batch === b.name).length > 0 &&
          active.filter((s) => s.batch === b.name).every(status)
          ? "View register"
          : "Mark attendance",
        () => go("Attendance", b.name),
        null,
        "link",
      ),
      recordActions("Batch",b),
    ]),
  );
  const labels = {
    Dashboard: "Overview",
    Attendance: "Attendance register",
    Fees: "Fee collection",
    Academics: "Exams & homework",
    Activity: "Activity log",
  };
  const paymentRows = receipts.map((f) => [
    "REC-" + String(f.seq).padStart(6, "0"),
    f.name,
    fmt(f.date),
    f.mode,
    money(f.amount),
    btn(
      f.voided ? "Voided" : "Receipt",
      () => show("Receipt", f),
      null,
      "link",
    ),
    recordActions("Payment",f),
  ]);
  const mainStats = stats([
    ["Active students", n, Users],
    ["Attendance rate", ratio(present, present + absent), CalendarCheck],
    ["Fees collected", money(total(income)), IndianRupee],
    ["Due to date", money(pending), Clock],
  ]);
  return (
    <div className="shell">
      {menu && <div className="shade" onClick={() => M(false)} />}
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <span className="brandLockup" role="img" aria-label="Lakshya" />
        </div>
        {Object.entries(nav).filter(([x])=>isOwner||x!=="Activity").map(([x, I], i) => (
          <div key={x}>
            {[0, 4, 7].includes(i) && (
              <h5>
                {i === 0 ? "Workspace" : i === 4 ? "Management" : "Insights"}
              </h5>
            )}
            {btn(x, () => go(x), I, page === x ? "active" : "")}
          </div>
        ))}
        <footer>
          {btn("Help & setup", () => show("Setup"), CircleHelp)}
          {btn("Admin access",()=>{if(leave())manage()},KeyRound)}
          {btn("Sign out",()=>{if(leave())logout()},LogOut)}
          <div className="user">
            <img className="badgeIcon" src="/brand/mark.png" alt="" />
            <b>
              {admin.id}<small>{admin.slot===0?"Owner":"Administrator"}</small>
            </b>
          </div>
        </footer>
      </aside>
      <div className="body">
        <header>
          <button className="mobile" aria-label="Open navigation" onClick={()=>M(true)}><Menu /></button>
          <span className="brandLockup compactLogo" role="img" aria-label="Lakshya" />
          <span className="crumb">
            Workspace <em>/</em> <b>{page}</b>
          </span>
          <span className="spacer" />
          <span className="day">
            <CalendarDays />
            {fmt(now)}
          </span>
          {btn(
            "Live register",
            () => show("Setup"),
            null,
            "good",
          )}
        </header>
        <main>
          {error && <p className="error">{error}</p>}
          <div className="row heading">
            <h1>{labels[page] || page}</h1>
            <div className="actions">
              {page === "Dashboard" &&
                btn("Take attendance", () => go("Attendance"), ClipboardCheck)}
              {names.length > 0 &&
                ["Dashboard", "Students"].includes(page) &&
                btn("Add student", addStudent, Plus, "primary")}
              {isOwner && page === "Students" && btn("Deleted students (" + deletedStudents.length + ")",()=>show("Deleted students"),Trash2)}
              {page === "Batches" && action("New batch", "Batch")}
              {["Fees", "Reports", "Expenses"].includes(page) && monthInput}
              {page === "Fees" &&
                active.length > 0 &&
                btn(
                  "Collect fee",
                  () => show("Payment", active[0]),
                  Plus,
                  "primary",
                )}
              {page === "Expenses" && action("Add expense", "Expense")}
              {isOwner && page === "Activity" &&
                btn(
                  "Export backup",
                  () =>
                    download(
                      "lakshya-" + now + ".json",
                      JSON.stringify(events),
                    ),
                  Download,
                )}
            </div>
          </div>
          {!names.length && page !== "Batches" && (
            <section className="row">
              <div>
                <h2>Start with a batch</h2>Create one shared batch for all
                standards. Class and board are set on each student.
              </div>
              {action("New batch", "Batch")}
            </section>
          )}
          {page === "Dashboard" && (
            <>
              {mainStats}
              {!!students.filter(s=>s.reference&&!s.reviewed).length&&<section className="row"><div><b>{students.filter(s=>s.reference&&!s.reviewed).length} imported profiles to review</b><small>Old balances and enrollment status are not verified. Review before relying on due totals.</small></div>{btn("Review students",()=>go("Students"))}</section>}
              <div className="grid">
                <section>
                  <div className="row">
                    <h2>Fee collections</h2>
                    <small>Last 6 months</small>
                  </div>
                  <div className="chart">
                    {[4, 3, 2, 1, 0].map((k) => (
                      <div key={k}>
                        <small>
                          ₹{(k * step) / 1000}
                          {k ? "k" : ""}
                        </small>
                        <hr />
                      </div>
                    ))}
                    <div className="bars">
                      {chart.map(([m, v]) => (
                        <div key={m}>
                          <div
                            title={money(v)}
                            style={{ height: (v / step) * 25 + "%" }}
                          >
                            <span>{money(v)}</span>
                          </div>
                          <small>
                            {new Date(m + "-01").toLocaleString("en", {
                              month: "short",
                            })}
                          </small>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
                <section>
                  <div className="row">
                    <h2>Today’s attendance</h2>
                    {btn("View", () => go("Attendance"), null, "link")}
                  </div>
                  <div
                    className="ring"
                    style={{
                      "--ring":
                        "conic-gradient(#ddc6ff " +
                        (100 * present) / (n || 1) +
                        "%,#d97595 0 " +
                        (100 * (present + absent)) / (n || 1) +
                        "%,#ffffff38 0)",
                    }}
                  >
                    <div>
                      <strong>
                        {present}/{n}
                      </strong>
                      <small>Present</small>
                    </div>
                  </div>
                  <div className="legend">
                    {[
                      ["Present", present],
                      ["Absent", absent],
                      ["Unmarked", n - present - absent],
                    ].map(([l, v]) => (
                      <span key={l}>
                        {l} <b>{v}</b>
                      </span>
                    ))}
                  </div>
                </section>
              </div>
              <section>
                <div className="row">
                  <h2>Batch overview</h2>
                  {btn("Manage batches", () => go("Batches"), null, "link")}
                </div>
                {batchTable}
              </section>
            </>
          )}
          {page === "Batches" && <section>{batchTable}</section>}
          {page === "Students" && (
            <section>
              <div className="row">
                {search}
                {btn(
                  "Export CSV",
                  () =>
                    csv("students", [
                      [
                        "ID",
                        "Name",
                        "Parent",
                        "Phone",
                        "Batch",
                        "Standard",
                        "Board",
                        "Fee",
                        "Joined",
                        "Left",
                      ],
                      ...students.map((s) => [
                        s.id,
                        s.name,
                        s.parent,
                        s.phone,
                        s.batch,
                        s.grade,
                        s.board,
                        s.fee,
                        s.join,
                        s.end,
                      ]),
                    ]),
                  Download,
                )}
              </div>
              {table(
                [
                  "Student",
                  "Class & board",
                  "Joined",
                  "Parent phone",
                  "Monthly fee",
                  "Status",
                  "Actions",
                ],
                students
                  .filter(matches)
                  .map((s) => [
                    profile(s),
                    groupName(s),
                    s.join ? fmt(s.join) : "Not recorded",
                    s.phone || "—",
                    money(s.fee),
                    s.end ? "Inactive" : s.reference&&!s.reviewed ? <span className="wait">Review needed</span> : "Active",
                    <div className="actions">{btn("Edit",()=>show("Student",s),Pencil,"link")}{isOwner && <button type="button" className="danger-link" aria-label={"Delete "+s.name} onClick={()=>show("Delete student",s)}><Trash2/> Delete</button>}</div>,
                  ]),
              )}
            </section>
          )}
          {page === "Attendance" && (
            <section>
              <div className="row">
                <h2>All students · {roster.length}</h2>
                {current && !draft && recordActions("Attendance",current)}
                <input
                  aria-label="Date"
                  type="date"
                  max={now}
                  value={date}
                  onChange={(e) => {
                    if (e.target.value && e.target.value <= now && leave()) {
                      F(e.target.value);
                      R(null);
                    }
                  }}
                />
              </div>
              <div className="row">
                <b>
                  {p} present · {a} absent · {roster.length - p - a} unmarked
                </b>
                {btn(
                  "All present",
                  () => {
                    if (
                      !a ||
                      confirm(
                        "Replace all absences with present for the entire register?",
                      )
                    )
                      R(Object.fromEntries(roster.map((s) => [s.id, "P"])));
                  },
                  Check,
                )}
              </div>
              <small className="hint">
                {!attendanceConnected
                    ? "WhatsApp not connected · A daily PNG and individual absence-message drafts are created after saving."
                    : date !== now
                      ? "Historical register · No alerts"
                      : "Only new absences trigger an alert to opted-in parents."}
              </small>
              {current && !draft && <>
                <div className="row">{btn("View daily attendance PNG",()=>show("Daily attendance report",current),Download,"primary")}</div>
                <details><summary>Individual absence messages</summary><AbsenceMessages event={current} students={roster} connected={attendanceConnected}/></details>
              </>}
              <div className="row">
                {search}
                {query && btn("Clear", () => Q(""))}
              </div>
              {roster.filter(matches).map((s) => (
                <div className="line" key={s.id}>
                  {profile(s)}
                  <small className="classLabel">{groupName(s)}</small>
                  <div className="actions">
                    {!draft && current?.marks?.[s.id] && recordActions("Attendance",current,s.id)}
                    {["P", "A"].map((v) => (
                      <button
                        key={v}
                        className={marks[s.id] === v ? v : ""}
                        onClick={() => R({ ...marks, [s.id]: v })}
                      >
                        {v === "P" ? "Present" : "Absent"}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {!roster.length ? (
                <p>No students enrolled on this date.</p>
              ) : (
                <div className="row dock">
                  <small>
                    {draft
                      ? "Unsaved changes"
                      : current
                        ? "Saved"
                        : "New session"}
                  </small>
                  <button
                    className="primary"
                    disabled={!draft || busy || p + a !== roster.length}
                    onClick={() =>
                      save({
                        kind: "Attendance",
                        batch: "All students",
                        date,
                        marks: Object.fromEntries(roster.map(s=>[s.id,marks[s.id]])),
                        send: attendanceConnected && date === now,
                      })
                    }
                  >
                    Save attendance
                  </button>
                </div>
              )}
            </section>
          )}
          {page === "Fees" && (
            <>
              <section>
                <div className="row">
                  <div>
                    <h2>
                      {money(pending)} due through{" "}
                      {period < thisMonth ? period : fmt(now)}
                    </h2>
                    <small>
                      Includes verified unpaid earlier cycles. Unreviewed imported students are excluded from dues until checked.
                    </small>
                  </div>
                  {btn(filter ? "Show month" : "All overdue & due today", () =>
                    G(!filter),
                  )}
                </div>
                {students.some(s=>s.reference&&!s.reviewed)&&<div className="hint">{students.filter(s=>s.reference&&!s.reviewed).length} imported students need review. <button type="button" onClick={()=>go("Students")}>Review roster</button></div>}
                {search}
                {table(
                  ["Student", "Tuition period", "Due date", "Balance", ""],
                  (filter ? unpaid : monthBills)
                    .filter((x) => matches(x.s))
                    .sort((x, y) => x.dueDate.localeCompare(y.dueDate))
                    .map((x) => [
                      profile(x.s),
                      <span>
                        {fmt(x.start)} – {fmt(x.end)}
                        <small>Joined {fmt(x.s.join)}</small>
                      </span>,
                      fmt(x.dueDate),
                      <b>
                        {money(x.balance)}
                        <small>
                          {x.balance
                            ? x.dueDate > now
                              ? "Upcoming"
                              : x.dueDate === now
                                ? "Due today"
                                : "Overdue"
                            : "Paid"}
                        </small>
                      </b>,
                      x.balance ? (
                        btn(
                          "Collect",
                          () =>
                            show("Payment", { ...x.s, cycleMonth: x.period }),
                          null,
                          "link",
                        )
                      ) : (
                        <span className="good">Paid</span>
                      ),
                    ]),
                )}
              </section>
              <section>
                <h2>Payments received · {period}</h2>
                {table(
                  ["Number", "Student", "Received", "Mode", "Paid", "", ""],
                  paymentRows,
                )}
              </section>
            </>
          )}
          {page === "Expenses" && (
            <section>
              <h2>Total expenses · {money(total(costs))}</h2>
              {table(
                ["Date", "Category", "Details", "Mode", "Amount", ""],
                costs.map((e) => [
                  fmt(e.date),
                  e.category,
                  e.note,
                  e.mode,
                  money(e.amount),
                  recordActions("Expense",e),
                ]),
              )}
            </section>
          )}
          {page === "Academics" && (
            <Academic
              {...{ students, tests, hw, show, connected, table, btn, del:recordActions }}
            />
          )}
          {page === "Reports" && (
            <>
              {stats([
                ["Received", money(total(income)), Wallet],
                ["Expenses", money(total(costs)), ReceiptText],
                [
                  "Net cash flow",
                  money(total(income) - total(costs)),
                  ChartColumn,
                ],
                ["Due to date", money(pending), Clock],
              ])}
              <section>
                <div className="row">
                  <h2>Cash flow register</h2>
                  {btn(
                    "Export CSV",
                    () =>
                      csv("ledger-" + period, [
                        [
                          "Date",
                          "Type",
                          "Details",
                          "Mode",
                          "Amount",
                          "Reference",
                        ],
                        ...[...income, ...costs].map((e) => [
                          e.date,
                          e.kind,
                          e.name || e.note,
                          e.mode,
                          e.kind === "Payment" ? e.amount : -e.amount,
                          e.seq,
                        ]),
                      ]),
                    Download,
                  )}
                </div>
                {table(
                  ["Method", "Received", "Spent", "Net"],
                  ["Cash", "UPI", "Bank"].map((m) => {
                    let x = total(income.filter((e) => e.mode === m)),
                      y = total(costs.filter((e) => e.mode === m));
                    return [m, money(x), money(y), money(x - y)];
                  }),
                )}
                <h3>Transactions</h3>
                {table(
                  ["Date", "Description", "Mode", "In", "Out", "Running net", ""],
                  [...income, ...costs]
                    .sort(
                      (a, b) => a.date.localeCompare(b.date) || a.seq - b.seq,
                    )
                    .map((e, i, list) => [
                      fmt(e.date),
                      e.name || e.note,
                      e.mode,
                      e.kind === "Payment" ? money(e.amount) : "—",
                      e.kind === "Expense" ? money(e.amount) : "—",
                      money(
                        list
                          .slice(0, i + 1)
                          .reduce(
                            (a, v) =>
                              a +
                              (v.kind === "Payment" ? 1 : -1) *
                                Number(v.amount),
                            0,
                          ),
                      ),
                      recordActions(e.kind,e),
                    ]),
                )}
              </section>
              <section>
                <div className="row">
                  <h2>Monthly attendance</h2>
                  {btn(
                    "Export CSV",
                    () =>
                      csv("attendance-" + month, [
                        ["Date", "Student ID", "Name", "Status"],
                        ...Object.values(sessions)
                          .filter((e) => e.date.startsWith(month))
                          .flatMap((e) =>
                            Object.entries(e.marks).map(([id, v]) => [
                              e.date,
                              id,
                              find(id)?.name,
                              v,
                            ]),
                          ),
                      ]),
                    Download,
                  )}
                </div>
                {table(
                  [
                    "Student",
                    "Present",
                    "Absent",
                    "Attendance",
                    "Monthly log",
                    "WhatsApp",
                  ],
                  billable.map((s) => {
                    let list = Object.values(sessions).filter(
                        (e) => e.date.startsWith(month) && e.marks[s.id],
                      ),
                      count = list.filter((e) => e.marks[s.id] === "P").length;
                    return [
                      profile(s),
                      count,
                      list.length - count,
                      ratio(count, list.length),
                      list.length
                        ? btn(
                            "Image",
                            () => show("Attendance image", { student:s, period:month }),
                            Download,
                          )
                        : "—",
                      delivery.find(
                            (v) => v.period === month && v.student === s.id,
                          )?.status || "Not sent",
                    ];
                  }),
                )}
              </section>
            </>
          )}
          {isOwner && page === "Activity" && (
            <section>
              <div className="row"><h2>Owner-only history</h2><div className="actions">{btn("All activity",()=>setAuditOnly(false),null,!auditOnly?"primary":"")}{btn("Deletions & restores",()=>setAuditOnly(true),Trash2,auditOnly?"primary":"")}</div></div>
              {table(
                ["Reference", "Action", "Details", "Admin", "Recorded"],
                events
                  .map((e,i)=>({...e,reference:i+1}))
                  .filter(e=>!auditOnly||e.kind==="Delete"||e.kind==="Void"||/deleted student|restored student/i.test(e.recordAction||""))
                  .reverse()
                  .map((e) => [
                    e.reference,
                    e.recordAction || e.kind,
                    [e.name || e.batch || e.note || e.date || "",e.target ? "Target: "+e.target:"",e.reason].filter(Boolean).join(" · "),
                    e.recordedBy || "—",
                    new Date(e.stamp).toLocaleString("en-IN", {
                      timeZone: "Asia/Kolkata",
                    }),
                  ]),
              )}
            </section>
          )}
        </main>
      </div>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
      {modal && (
        <div className="overlay">
          <section
            className={["Receipt","Attendance image","Test image","Daily attendance report"].includes(kind) ? "paperModal" : ""}
            role="dialog"
            aria-label={kind}
          >
            <div className="row nop">
              <h2>
                {kind === "Student"
                  ? student
                    ? "Edit student"
                    : "Add student"
                  : kind === "Payment"
                    ? "Collect fee"
                    : kind}
              </h2>
              {btn("Close", () => O(null), X, "link")}
            </div>
            {kind === "Setup" ? (
              <>
                <span className="brandLockup setupLogo" role="img" aria-label="Lakshya" />
                <p>
                  Your live records are saved privately. The owner can use Activity to download a backup.
                </p>
                <p>
                  Start by creating a batch and adding students. Your first fee
                  is due one month after joining. A 15 May admission covers 15
                  May to 14 June and is due 15 June. Short months use their last
                  day. Earlier fee months are treated as cycle start months.
                  Create a new student ID if a student rejoins. One shared
                  attendance register per day covers every standard.
                </p>
                <p>
                  Download or share a PNG receipt, attendance report or individual test report. WhatsApp image sending is manual until API setup is complete. Google Drive backup is disconnected.
                </p>
              </>
            ) : kind === "Receipt" ? (
              <Receipt
                e={student}
                s={find(student.student)}
                {...{ fees, show, del:recordActions }}
              />
            ) : kind === "Payment" ? (
              <Payment
                initial={student}
                {...{ students, valid, now, save, busy }}
              />
            ) : kind === "Messages" ? (
              <><Messages event={student} {...{ students, show }} />{recordActions(student.kind,student)}</>
            ) : kind === "Daily attendance report" ? (
              <DailyAttendanceReport event={student} students={students} connected={attendanceConnected}/>
            ) : kind === "Attendance image" ? (
              <ReportImage type="attendance" data={{log:getLog(sessions,student.student,student.period)}} student={student.student}/>
            ) : kind === "Test image" ? (
              <ReportImage type="test" data={{event:student.event,summary:results(student.event.scores,student.event.max)}} student={student.student}>
                <button onClick={()=>show("Messages",student.event)}>Back to test results</button>{recordActions("Exam",student.event,student.student.id)}
              </ReportImage>
            ) : ["Exam", "Homework"].includes(kind) ? (
              <Composer {...{ kind, students, save, busy, connected }} />
            ) : kind === "Deleted students" ? (
              <>
                <p>Deleted students are hidden from the register, attendance, fees and report totals. Restore a student to bring back the original record and all linked history.</p>
                {deletedStudents.length ? table(
                  ["Student", "Class & board", "Deleted on", "Action"],
                  deletedStudents.map(s => [
                    <span><b>{s.name}</b><small>{s.id}</small></span>,
                    groupName(s),
                    s.stamp ? new Date(s.stamp).toLocaleDateString("en-IN",{timeZone:"Asia/Kolkata"}) : "—",
                    btn("Restore",()=>show("Restore student",s),RotateCcw,"primary"),
                  ]),
                ) : <div className="hint">No deleted students.</div>}
              </>
            ) : kind === "Delete student" ? (
              <>
                <div className="delete-summary">
                  <Trash2 aria-hidden="true"/>
                  <div><b>{student.name}</b><small>{student.id} · {groupName(student)}</small></div>
                </div>
                <p>This removes the student from your active records and reports. Their linked attendance, test results and fee receipts will also be hidden until restored.</p>
                {(() => {
                  const payments=valid.filter(f=>f.student===student.id);
                  const attendanceDays=Object.values(sessions).filter(e=>e.marks?.[student.id]).length;
                  const exams=tests.filter(e=>student.id in (e.scores||{})).length;
                  return <div className="delete-impact">
                    <div><span>Recorded fees</span><b>{money(total(payments))}</b></div>
                    <div><span>Attendance days</span><b>{attendanceDays}</b></div>
                    <div><span>Test records</span><b>{exams}</b></div>
                  </div>;
                })()}
                <p className="hint">This action is reversible in Students → Deleted students. For real students who have left, use the leaving date instead to retain their historical fees and reports.</p>
                {passwordForm(studentVisibilityEvent(student,true),"Delete student")}
              </>
            ) : kind === "Restore student" ? (
              <>
                <p>Restore <b>{student.name}</b> ({student.id}) and all their linked records? Their original joining and leaving dates will be kept.</p>
                {passwordForm(studentVisibilityEvent(student,false),"Restore student",false)}
              </>
            ) : kind === "Edit record" ? (
              <EditRecord data={student} students={students} now={now} busy={busy} save={save} close={()=>O(null)} />
            ) : kind === "Delete record" ? (
              <>
                <div className="delete-summary"><Trash2/><div><b>Delete {student.label}</b><small>{student.description}</small></div></div>
                <p>{student.entity==="Batch"?"Students will remain enrolled, but will be unassigned from this batch. Their fees, attendance and tests will be preserved.":student.entity==="Payment"?"This payment will be removed from fee collection and the cash flow register. The outstanding balance will be recalculated.":"This record will be removed from active registers and reports."}</p>
                <p className="hint">Only the owner can confirm. The original record and deletion will remain in your private Activity log. Previously shared messages or images cannot be recalled.</p>
                {passwordForm({kind:"Delete",entity:student.entity,target:student.target,student:student.student},"Delete "+student.label)}
              </>
            ) : kind === "Profile" ? (
              <>
                <img className="printLogo" src="/brand/lockup-dark.png" alt="Lakshya" /><h1>{student.name}</h1>
                <p>
                  {student.id} · {groupName(student)} · {money(student.fee)}
                  /month
                </p>
                <p>
                  {student.parent} {student.phone} · Joined {student.join ? fmt(student.join) : "Not recorded"}
                </p>
                <div className="actions nop">
                  {btn("Edit details", () => show("Student", student))}
                  {isOwner && btn("Delete student", () => show("Delete student", student), Trash2, "danger-link")}
                  {!student.end &&
                    btn(
                      "Collect fee",
                      () => show("Payment", student),
                      Plus,
                      "primary",
                    )}
                </div>
                <h3>Payments</h3>
                {table(
                  ["Month", "Amount", "Receipt", ""],
                  valid
                    .filter((e) => e.student === student.id)
                    .map((e) => [
                      e.info?.start&&e.info?.end ? fmt(e.info.start)+" – "+fmt(e.info.end) : fmt(cycle(student, e.period).start),
                      money(e.amount),
                      btn(
                        "REC-" + String(e.seq).padStart(6),
                        () => show("Receipt", e),
                        null,
                        "link",
                      ),
                      recordActions("Payment",e),
                    ]),
                )}
                <h3>Attendance</h3>
                {table(
                  ["Session", "Status", ""],
                  Object.values(sessions)
                    .filter((e) => e.marks[student.id])
                    .map((e) => [
                      fmt(e.date),
                      e.marks[student.id] === "P" ? "Present" : "Absent",
                      recordActions("Attendance",e,student.id),
                    ]),
                )}
                <h3>Test scores</h3>
                {table(
                  ["Test", "Marks", "Result", ""],
                  tests
                    .filter((e) => student.id in e.scores)
                    .map((e) => [
                      e.name,
                      e.scores[student.id] === "A"
                        ? "Absent"
                        : e.scores[student.id] + "/" + e.max,
                      e.scores[student.id] === "A"
                        ? "—"
                        : ratio(e.scores[student.id], e.max),
                      recordActions("Exam",e,student.id),
                    ]),
                )}
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  let v = Object.fromEntries(new FormData(e.currentTarget));
                  for (let k in v) v[k] = v[k].trim();
                  if (
                    kind === "Batch" &&
                    names.some((x) => x.toLowerCase() === v.name.toLowerCase())
                  )
                    return alert("Batch already exists.");
                  if (kind === "Student") {
                    v.optIn = v.optIn === "on";
                    v.reviewed = v.reviewed === "on";
                    if (
                      student &&
                      student.join !== v.join &&
                      fees.some((f) => f.student === student.id && !f.voided)
                    )
                      return alert(
                        "Joining date is fixed once a payment exists.",
                      );
                    v.id = student?.id || reservedId;
                    if (student) v = { ...student, ...v };
                    v.deleted = false;
                    v.recordAction = student ? "Edited student" : "Added student";
                    if (v.end && v.end < v.join)
                      return alert("Check the leaving date.");
                  }
                  if (kind === "Void") return;
                  save({ ...v, kind });
                }}
              >
                {kind === "Batch" && (
                  <>
                    {field("Batch name", "name", "", "text", {
                      pattern: ".*\\S.*",
                    })}
                    {field("Subject", "subject")}
                    {field("Start time", "time", "16:00", "time")}
                  </>
                )}
                {kind === "Student" && (
                  <>
                    {field("Student name", "name", student?.name, "text", {
                      pattern: ".*\\S.*",
                    })}
                    {field("Parent name", "parent", student?.parent,"text",{required:false})}
                    {field(
                      "Parent mobile · 10 digits",
                      "phone",
                      student?.phone,
                      "tel",
                      { pattern: "[0-9]{10}",required:false },
                    )}
                    <div className="pair">
                      <label>Standard<select name="grade" required defaultValue={student?.grade||""} onChange={e=>{if(!student){const form=e.currentTarget.form,fee=form.elements.namedItem("fee"),batchEl=form.elements.namedItem("batch");if(fee&&defaultFees[e.target.value])fee.value=defaultFees[e.target.value];if(batchEl&&names.includes("Class "+e.target.value))batchEl.value="Class "+e.target.value;}}}><option value="">Choose class</option>{grades.map(g=><option key={g} value={g}>{g}</option>)}</select></label>
                      {pick(
                        "Board",
                        "board",
                        ["", ...boards],
                        student?.board || "Other",
                      )}
                    </div>
                    <label className="opt">
                      <input
                        type="checkbox"
                        name="optIn"
                        defaultChecked={student?.optIn}
                      />
                      Parent agreed to WhatsApp homework, test results, absence
                      alerts and monthly attendance images
                    </label>
                    {field(
                      "Joining date",
                      "join",
                      student ? student.join : now,
                      "date",
                      {
                        max: now,
                        min: "2000-01-01",
                        required: !student?.reference,
                        readOnly:
                          student &&
                          fees.some(
                            (f) => f.student === student.id && !f.voided,
                          ),
                      },
                    )}
                    {student ? (
                      <>
                        {names.length>0 && <label>Batch<select name="batch" defaultValue={student.batch||""}><option value="">Unassigned</option>{names.map(n=><option key={n}>{n}</option>)}</select></label>}
                        {field(
                          "Leaving date · optional",
                          "end",
                          student.end,
                          "date",
                          { required: false, max: now },
                        )}
                        {field("Monthly fee ₹","fee",student.fee,"number",{min:0,step:1})}{student.reference&&<div className="hint"><b>Imported tracker reference</b><p>Original joining date: {student.referenceJoined||"Missing"} · Paid till: {student.referencePaidTill||"Missing"} · Next due: {student.referenceNextDue||"Missing"}</p><small>Confirm actual enrollment and balances before including in dues. Opening coverage records prior settled cycles without creating cash receipts.</small>{field("Confirmed last fully paid cycle (start month)","openingThrough",student.openingThrough||"","month",{required:false,max:now.slice(0,7)})}<label className="opt"><input type="checkbox" name="reviewed" defaultChecked={student.reviewed}/> Enrollment and opening fee history verified</label></div>}
                        <small>
                          Joining date is locked after payments. Monthly fee cannot be lower than an already paid cycle.
                        </small>
                      </>
                    ) : (
                      <>
                        {pick("Batch", "batch", names)}
                        {field("Monthly fee ₹", "fee", 500, "number", {
                          min: 0,
                        })}
                      </>
                    )}
                  </>
                )}
                {kind === "Expense" && (
                  <>
                    {pick("Category", "category", [
                      "Teaching materials",
                      "Electricity",
                      "Salaries",
                      "Marketing",
                      "Maintenance",
                      "Other",
                    ])}
                    {field("Description", "note")}
                  </>
                )}
                {kind === "Expense" && (
                  <>
                    {field("Amount ₹", "amount", "", "number", { min: 1 })}
                    {pick("Payment method", "mode", ["UPI", "Cash", "Bank"])}
                    {field("Transaction date", "date", now, "date", {
                      max: now,
                    })}
                  </>
                )}
                {kind === "Void" && (
                  <>
                    <p>
                      This will reverse {money(student.amount)} and keep the
                      original record in Activity.
                    </p>
                    {field("Reason for reversal", "reason")}
                  </>
                )}
                <button
                  className="primary"
                  disabled={busy}
                >
                  {busy
                    ? "Saving…"
                    : kind === "Payment"
                      ? "Record payment & create receipt"
                      : kind === "Void"
                        ? "Confirm reversal"
                        : "Save"}
                </button>
              </form>
            )}
            {error && <p className="error">{error}</p>}
          </section>
        </div>
      )}
    </div>
  );
}

function EditRecord({data,students,now,busy,save,close}){
  const {entity,item,student:studentId}=data;
  const target=entity==="Batch"?item.name:entity==="Attendance"?item.date:item.seq;
  const ids=(entity==="Attendance"?Object.keys(item.marks):entity==="Exam"?Object.keys(item.scores):[]).filter(id=>!studentId||id===studentId);
  const studentName=id=>students.find(s=>s.id===id)?.name||id;
  const [scores,S]=useState({...item.scores});
  const [max,M]=useState(item.max||20);
  const modes=["UPI","Cash","Bank"];
  const categories=["Teaching materials","Electricity","Salaries","Marketing","Maintenance","Other"];
  function submit(e){
    e.preventDefault();
    const v=Object.fromEntries(new FormData(e.currentTarget)); let patch=v;
    if(entity==="Attendance")patch={marks:Object.fromEntries(ids.map(id=>[id,v["mark-"+id]]))};
    if(entity==="Exam")patch={name:v.name,date:v.date,max:studentId?item.max:max,scores:Object.fromEntries(ids.map(id=>[id,scores[id]]))};
    save({kind:"Edit",entity,target,patch});
  }
  return <form onSubmit={submit}>
    <p className="hint">Changes update the current record and reports. The original record remains in the owner's activity history. No messages are sent automatically.</p>
    {entity==="Batch"&&<>{field("Batch name","name",item.name)}{field("Subject","subject",item.subject)}{field("Start time","time",item.time,"time")}</>}
    {entity==="Payment"&&<>
      {<label>Student<select name="student" defaultValue={item.student}>{students.map(s=><option key={s.id} value={s.id}>{s.name} · {s.id}</option>)}</select></label>}
      {field("First fee cycle","period",item.period,"month")}{field("Number of months","count",item.count||1,"number",{min:1,max:12,step:1})}{field("Custom amount ₹","amount",item.amount,"number",{min:1,step:1})}
      {pick("Payment method","mode",modes,item.mode)}{field("Received on","date",item.date,"date",{max:now})}
      
    </>}
    {entity==="Expense"&&<>{pick("Category","category",[...new Set([item.category,...categories].filter(Boolean))],item.category)}{field("Description","note",item.note)}{field("Amount ₹","amount",item.amount,"number",{min:1,step:1})}{pick("Payment method","mode",modes,item.mode)}{field("Transaction date","date",item.date,"date",{max:now})}</>}
    {entity==="Attendance"&&<><h3>{fmt(item.date)}</h3>{ids.map(id=><label key={id}>{studentName(id)}<select name={"mark-"+id} defaultValue={item.marks[id]}><option value="P">Present</option><option value="A">Absent</option></select></label>)}</>}
    {entity==="Homework"&&<>{field("Subject / assignment title","name",item.name)}<label>Assignment<textarea name="note" defaultValue={item.note} required rows={4}/></label>{field("Due date","date",item.date,"date")}</>}
    {entity==="Exam"&&<>{field("Test title","name",item.name)}{field("Test date","date",item.date,"date",{max:now})}
      <label>Maximum marks<input type="number" min="1" max="10000" disabled={!!studentId} value={max} onChange={e=>M(e.target.value)} required/></label>
      {ids.map(id=><div className="score" key={id}><b>{studentName(id)}</b><input aria-label={"Marks for "+studentName(id)} type="number" min="0" max={max} step=".01" required disabled={scores[id]==="A"} value={scores[id]==="A"?"":scores[id]} onChange={e=>S({...scores,[id]:e.target.value})}/><button type="button" className={scores[id]==="A"?"A":""} onClick={()=>S({...scores,[id]:scores[id]==="A"?"": "A"})}>Absent</button></div>)}
    </>}
    <div className="actions"><button type="button" onClick={close}>Cancel</button><button className="primary" disabled={busy}>{busy?"Saving…":"Save changes"}</button></div>
  </form>;
}
