"use client";
import { useEffect, useRef, useState } from "react";
import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  GraduationCap,
  UserPlus,
  SlidersHorizontal,
  Menu,
  X,
  Plus,
  Search,
  CalendarDays,
  CircleHelp,
  LogOut,
  KeyRound,
  Trash2,
  RotateCcw,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Ban,
} from "lucide-react";
import Access from "./login";
import {
  today,
  money,
  fmt,
  derive,
  studentVisibilityEvent,
  EXPENSE_CATEGORIES,
  PAYMENT_MODES,
  nextPrefixedId,
} from "./data";
import { boards, grades, results } from "./cycles";
import { getLog } from "./monthly";
import { Academic, Composer, Messages } from "./academic";
import { Receipt, Payment } from "./receipt";
import DailyAttendanceReport from "./DailyAttendanceReport";
import ReportImage from "./ReportImage";
import GlobalSearch from "./components/GlobalSearch";
import LakshyaPulse from "./components/LakshyaPulse";
import StudentsView from "./components/StudentsView";
import Student360 from "./components/Student360";
import AttendanceView from "./components/AttendanceView";
import FeesFinanceView from "./components/FeesFinanceView";
import AdmissionsView from "./components/AdmissionsView";
import MoreView from "./components/MoreView";

const NAV_ITEMS = [
  { id: "Lakshya Pulse", label: "Lakshya Pulse", short: "Pulse", icon: LayoutDashboard },
  { id: "Students", label: "Students", short: "Students", icon: Users },
  { id: "Attendance", label: "Attendance", short: "Attend", icon: CalendarCheck },
  { id: "Fees & Finance", label: "Fees & Finance", short: "Fees", icon: Wallet },
  { id: "Academics", label: "Academics", short: "Academics", icon: GraduationCap },
  { id: "Admissions", label: "Admissions", short: "Admissions", icon: UserPlus },
  { id: "More", label: "More", short: "More", icon: SlidersHorizontal },
];

const MOBILE_NAV = ["Lakshya Pulse", "Students", "Attendance", "Fees & Finance", "More"];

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
      <input required name={name} defaultValue={value} type={type} {...options} />
    </label>
  );
}

function pick(label, name, values, initial) {
  return (
    <label>
      {label}
      <select required name={name} defaultValue={initial}>
        {values.map((x) => <option key={x}>{x}</option>)}
      </select>
    </label>
  );
}

function table(labels, rows) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>{labels.map((k, i) => <th key={i}>{k}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>{r.map((v, k) => <td key={k}>{v}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">No records to show yet.</p>}
    </div>
  );
}

function downloadText(name, content) {
  const url = URL.createObjectURL(new Blob([content], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function exportCsv(name, rows) {
  downloadText(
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

async function resizePhoto(file) {
  const bitmap = await createImageBitmap(file);
  const max = 220;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.78);
}

export default function Page() {
  return <Access>{(admin, manage, logout) => <Workspace {...{ admin, manage, logout }} />}</Access>;
}

function Workspace({ admin, manage, logout }) {
  const pendingSave = useRef(null);
  const saving = useRef(false);

  const [live, setLive] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attendanceConnected, setAttendanceConnected] = useState(false);

  const [page, setPage] = useState("Lakshya Pulse");
  const [navParams, setNavParams] = useState({});
  const [menu, setMenu] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [photoDraft, setPhotoDraft] = useState("");
  const [date, setDate] = useState("");
  const [month, setMonth] = useState("");
  const [draft, setDraft] = useState(null);

  async function loadRegister() {
    setLoadError("");
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      const r = await fetch("/api", { cache: "no-store", signal: controller.signal });
      clearTimeout(timer);
      if (!r.ok) throw Error("Could not load live register.");
      setAttendanceConnected(r.headers.get("X-Messaging") === "ready");
      const data = await r.json();
      setLive(data);
    } catch {
      setLoadError("Unable to load records. Check your connection and retry.");
    }
  }

  useEffect(() => {
    setDate(today());
    setMonth(today().slice(0, 7));
    loadRegister();
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setModal(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!draft) return;
    const beforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [draft]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3600);
    return () => clearTimeout(t);
  }, [toast]);

  if (!month || (!live && !loadError)) {
    return (
      <main className="splash" role="status">
        <span className="brandLockup" role="img" aria-label="Opening Lakshya" />
        <small className="splash-sub">Loading Lakshya ERP 2.0…</small>
      </main>
    );
  }

  if (!live) {
    return (
      <div className="authFrame">
        <section className="authCard">
          <span className="brandLockup" role="img" aria-label="Lakshya" />
          <h1>Connection interrupted</h1>
          <p role="alert" className="error">{loadError}</p>
          <button type="button" className="primary" onClick={loadRegister}>
            <RefreshCw /> Retry loading register
          </button>
        </section>
      </div>
    );
  }

  const isOwner = admin.slot === 0;
  const now = today();
  const {
    reservedId,
    students,
    deletedStudents,
    batches,
    sessions,
    fees,
    expenses,
    tests,
    hw,
    holidays,
    syllabus,
    enquiries,
    studentNotes,
    commLogs,
    settings,
  } = derive(live);

  const valid = fees.filter((f) => !f.voided);
  const names = batches.map((b) => b.name);
  const defaultFees = settings.defaultFees || {
    "1": 500, "2": 500, "3": 500, "4": 500, "5": 500, "6": 500,
    "7": 700, "8": 800, "9": 900, "10": 1200, "11": 1500, "12": 1800,
  };

  function leave() {
    return !draft || confirm("Discard unsaved attendance changes?");
  }

  function navigate(targetPage, params = {}) {
    if (!leave()) return;
    setPage(targetPage);
    setNavParams(params || {});
    setDraft(null);
    setMenu(false);
    setError("");
    window.scrollTo(0, 0);
  }

  const show = (type, item) => {
    if (!isOwner && ["Delete student", "Restore student", "Deleted students", "Delete record", "Void"].includes(type)) {
      setToast("Only the owner account can perform this action.");
      return;
    }
    setError("");
    setPhotoDraft(item?.photo || "");
    setModal({ type, item });
  };

  async function save(event, password, opts = {}) {
    if (saving.current || busy) return;
    const key = JSON.stringify(event);
    const attempt =
      pendingSave.current && pendingSave.current.key === key
        ? pendingSave.current
        : {
            key,
            seq: live.length + 1,
            id:
              crypto.randomUUID?.() ||
              Array.from(crypto.getRandomValues(new Uint8Array(18)), (v) =>
                v.toString(16).padStart(2, "0"),
              ).join(""),
          };

    saving.current = true;
    setBusy(true);
    setError("");
    pendingSave.current = attempt;

    try {
      const body = JSON.stringify({
        event,
        seq: attempt.seq,
        mutationId: attempt.id,
        ...(password !== undefined ? { password } : {}),
        ...(opts.allowDuplicate ? { allowDuplicate: true } : {}),
      });

      let result = null;
      for (let i = 0; i < 2; i++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 20000);
        let r;
        try {
          r = await fetch("/api", {
            method: "POST",
            credentials: "same-origin",
            cache: "no-store",
            headers: { "Content-Type": "application/json", "X-Lakshya": "1" },
            body,
            signal: controller.signal,
          });
        } catch {
          clearTimeout(timer);
          if (i === 0) {
            await new Promise((res) => setTimeout(res, 700));
            continue;
          }
          throw Error("Connection interrupted. Please check your network and tap Save again to safely confirm.");
        }
        clearTimeout(timer);
        const msg = await r.json().catch(() => null);
        if (r.ok && msg?.saved === true) {
          result = msg;
          break;
        }
        // On conflict with refreshed history, sync immediately & unblock future saves.
        if (r.status === 409 && Array.isArray(msg?.latestHistory)) {
          setLive(msg.latestHistory);
          pendingSave.current = null;
          throw Error(msg.error || "Register updated by another session. Review and try again.");
        }
        if (r.status === 409 && msg?.duplicateWarning) {
          pendingSave.current = null;
          throw Error(msg.error);
        }
        if ((r.status >= 500 || r.status === 429) && i === 0) {
          await new Promise((res) => setTimeout(res, 700));
          continue;
        }
        pendingSave.current = null;
        throw Error(msg?.error || "Save could not be confirmed. Check details and retry.");
      }

      if (!result) throw Error("Save not confirmed. Retry safely.");
      pendingSave.current = null;

      if (Array.isArray(result.history)) setLive(result.history);
      const savedEvent = result.event || event;
      const seq = result.seq || attempt.seq;

      if (event.kind === "Attendance" || (["Delete", "Edit"].includes(event.kind) && event.entity === "Attendance")) {
        setDraft(null);
      }

      // If converting an enquiry, update the enquiry record cleanly right after student save.
      if (event.kind === "Student" && event._sourceEnquiryId) {
        const src = enquiries.find((x) => x.id === event._sourceEnquiryId);
        if (src && Array.isArray(result.history)) {
          const nextSeq = result.history.length + 1;
          fetch("/api", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json", "X-Lakshya": "1" },
            body: JSON.stringify({
              seq: nextSeq,
              mutationId: crypto.randomUUID?.() || undefined,
              event: {
                ...src,
                kind: "Enquiry",
                stage: "Admission confirmed",
                convertedStudentId: savedEvent.id || event.id,
              },
            }),
          })
            .then((r) => r.json())
            .then((d) => Array.isArray(d?.history) && setLive(d.history))
            .catch(() => {});
        }
      }

      setModal(null);

      if (event.kind === "Attendance") show("Daily attendance report", savedEvent);
      else if (event.kind === "Payment") show("Receipt", { ...savedEvent, seq });
      else if (["Exam", "Homework"].includes(event.kind)) show("Messages", { ...savedEvent, seq });

      setToast(savedEvent.recordAction || event.kind + " saved");
    } catch (err) {
      setError(err.message || "Save failed. Please retry.");
      setToast(err.message || "Save failed");
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  const passwordForm = (event, label, destructive = true) => (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        save(
          { ...event, ...(data.get("reason") ? { reason: String(data.get("reason")) } : {}) },
          String(data.get("ownerPassword") || ""),
        );
      }}
    >
      {field("Owner password", "ownerPassword", "", "password", { autoComplete: "current-password", autoFocus: true })}
      {field("Reason (optional)", "reason", "", "text", { required: false, maxLength: 500 })}
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => setModal(null)}>Cancel</button>
        <button type="submit" className={destructive ? "danger-action" : "primary"} disabled={busy}>
          {destructive ? <Trash2 /> : <RotateCcw />}
          {busy ? "Verifying…" : label}
        </button>
      </div>
    </form>
  );

  const deleteRecord = (entity, item, studentId) => {
    if (!isOwner) return;
    const target = entity === "Batch" ? item.name : entity === "Attendance" ? item.date : item.seq;
    const label =
      entity === "Payment"
        ? "fee record"
        : entity === "Exam"
          ? studentId ? "test result" : "test"
          : entity === "Attendance"
            ? studentId ? "attendance mark" : "attendance register"
            : entity.toLowerCase();
    show("Delete record", {
      entity,
      target,
      student: studentId,
      label,
      description: [item.name || item.note || item.date, studentId].filter(Boolean).join(" · "),
      item,
    });
  };

  const recordActions = (entity, item, studentId) => (
    <div className="actions">
      {btn("Edit", () => show("Edit record", { entity, item, student: studentId }), Pencil, "link")}
      {isOwner && entity !== "Payment" && entity !== "Expense" && btn("Delete", () => deleteRecord(entity, item, studentId), Trash2, "danger-link")}
    </div>
  );

  const profile = (s) => (
    <button type="button" className="person" onClick={() => show("Profile", s)}>
      <i className={"i" + (Number((s.id || "0").slice(2)) % 4)}>
        {(s.name || "?").split(" ").map((x) => x[0]).join("").slice(0, 2)}
      </i>
      <span>
        {s.name}
        <small>{s.id}{s.reference && !s.reviewed ? " · Review needed" : ""}</small>
      </span>
    </button>
  );

  const openEnqCount = enquiries.filter((e) => !["Admission confirmed", "Not interested"].includes(e.stage)).length;
  const pendingAttToday = batches.filter((b) => {
    const list = students.filter((s) => !s.end && s.batch === b.name && (!s.join || s.join <= now));
    return list.length > 0 && list.some((s) => !["P", "A"].includes(sessions[now]?.marks?.[s.id]));
  }).length;

  const modalKind = modal?.type;
  const modalItem = modal?.item;
  const isWide = modalKind === "Profile";
  const isPaper = ["Receipt", "Attendance image", "Test image", "Daily attendance report"].includes(modalKind);

  // Build historical trend points for individual test report cards
  function testTrendFor(studentObj, testEvent) {
    if (!studentObj) return [];
    return tests
      .filter((t) => {
        const sc = t.scores?.[studentObj.id];
        return sc != null && sc !== "" && sc !== "A" && Number.isFinite(Number(sc)) && Number(t.max) > 0;
      })
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""))
      .map((t) => ({ label: t.name, pct: (Number(t.scores[studentObj.id]) * 100) / Number(t.max) }));
  }

  return (
    <div className="shell">
      {menu && <div className="shade" onClick={() => setMenu(false)} />}

      {/* Sidebar (7 Primary Sections) */}
      <aside className={menu ? "open" : ""}>
        <div className="brand">
          <span className="brandLockup" role="img" aria-label="Lakshya Educational Hub" />
        </div>
        <div className="nav-list">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const badge =
              id === "Attendance" && pendingAttToday > 0 && !holidays.some((h) => h.date === now)
                ? pendingAttToday
                : id === "Admissions" && openEnqCount > 0
                  ? openEnqCount
                  : 0;
            return (
              <button
                key={id}
                type="button"
                className={page === id ? "active" : ""}
                onClick={() => navigate(id)}
              >
                <Icon />
                <span>{label}</span>
                {badge > 0 && <span className="nav-badge">{badge}</span>}
              </button>
            );
          })}
        </div>

        <footer>
          {btn("Help & guide", () => show("Setup"), CircleHelp)}
          {btn("Admin access", () => { if (leave()) manage(); }, KeyRound)}
          {btn("Sign out", () => { if (leave()) logout(); }, LogOut)}
          <div className="user">
            <img className="badgeIcon" src="/brand/mark.png" alt="" />
            <b>
              {admin.id}
              <small>{admin.slot === 0 ? "Owner" : "Administrator"}</small>
            </b>
          </div>
        </footer>
      </aside>

      {/* Main Content */}
      <div className="body">
        <header>
          <button type="button" className="mobile" aria-label="Open navigation" onClick={() => setMenu(true)}>
            <Menu />
          </button>
          <span className="brandLockup compactLogo" role="img" aria-label="Lakshya" />
          <span className="crumb">
            {settings.shortName || "Lakshya"} <em>/</em> <b>{page}</b>
          </span>
          <span className="spacer" />
          {admin.sandbox && (
            <span className="sandbox-pill header-sandbox">
              <ShieldCheck /> Sandbox Preview
            </span>
          )}
          <button
            type="button"
            className="search-trigger"
            onClick={() => setSearchOpen(true)}
            aria-label="Global search"
          >
            <Search />
            <span className="st-label">Search students, receipts…</span>
            <kbd>⌘K</kbd>
          </button>
          <span className="day">
            <CalendarDays /> {fmt(now)}
          </span>
        </header>

        <main>
          <div className="row heading">
            <div>
              <h1>{page}</h1>
              {page === "Lakshya Pulse" && (
                <small>{settings.instituteName} · {settings.location} · AY {settings.academicYear}</small>
              )}
            </div>
            <div className="actions">
              {page === "Students" && (
                <button type="button" className="primary" onClick={() => (names.length ? show("Student") : show("Batch"))}>
                  <Plus /> Add student
                </button>
              )}
              {page === "Lakshya Pulse" && names.length > 0 && (
                <button type="button" className="primary" onClick={() => show("Payment", students.find((s) => !s.end))}>
                  <Plus /> Collect fee
                </button>
              )}
            </div>
          </div>

          {!names.length && page !== "More" && (
            <section className="row" style={{ marginBottom: 16 }}>
              <div>
                <h2>Create your first batch</h2>
                <small>Add a batch before registering students and marking attendance.</small>
              </div>
              {btn("New batch", () => show("Batch"), Plus, "primary")}
            </section>
          )}

          {page === "Lakshya Pulse" && (
            <LakshyaPulse
              students={students}
              batches={batches}
              sessions={sessions}
              validFees={valid}
              expenses={expenses}
              tests={tests}
              syllabus={syllabus}
              enquiries={enquiries}
              holidays={holidays}
              history={live}
              isOwner={isOwner}
              now={now}
              onNavigate={navigate}
              onOpenStudent={(s) => show("Profile", s)}
              onQuickAction={(kind) => {
                if (kind === "Payment") show("Payment", students.find((s) => !s.end));
                else if (kind === "Student") show(names.length ? "Student" : "Batch");
                else if (kind === "Enquiry") navigate("Admissions");
                else show(kind);
              }}
            />
          )}

          {page === "Students" && (
            <StudentsView
              students={students}
              batches={batches}
              validFees={valid}
              isOwner={isOwner}
              deletedCount={deletedStudents.length}
              show={show}
              exportCsv={exportCsv}
              profile={profile}
            />
          )}

          {page === "Attendance" && (
            <AttendanceView
              students={students}
              batches={batches}
              sessions={sessions}
              holidays={holidays}
              date={date}
              setDate={setDate}
              draft={draft}
              setDraft={setDraft}
              initialBatch={navParams.batch || ""}
              now={now}
              connected={attendanceConnected}
              busy={busy}
              save={save}
              show={show}
              leave={leave}
              recordActions={recordActions}
              profile={profile}
            />
          )}

          {page === "Fees & Finance" && (
            <FeesFinanceView
              students={students}
              allFees={fees}
              expenses={expenses}
              month={month}
              setMonth={setMonth}
              now={now}
              isOwner={isOwner}
              busy={busy}
              initialTab={navParams.tab || "collection"}
              initialFilter={navParams.filter || "month"}
              show={show}
              save={save}
              recordActions={recordActions}
              profile={profile}
              exportCsv={exportCsv}
            />
          )}

          {page === "Academics" && (
            <Academic
              students={students}
              batches={batches}
              tests={tests}
              hw={hw}
              syllabus={syllabus}
              initialTab={navParams.tab || "tests"}
              show={show}
              save={save}
              busy={busy}
              table={table}
              btn={btn}
              del={recordActions}
              now={now}
            />
          )}

          {page === "Admissions" && (
            <AdmissionsView
              enquiries={enquiries}
              students={students}
              initialStage={navParams.stage || ""}
              now={now}
              busy={busy}
              save={save}
              onConvertToStudent={(enq) => show("Student", { _converting: enq, name: enq.name, parent: enq.parent, phone: enq.phone, grade: enq.grade, board: enq.board, school: enq.school, fee: enq.proposedFee, join: now })}
            />
          )}

          {page === "More" && (
            <MoreView
              initialTab={navParams.tab || "reports"}
              students={students}
              batches={batches}
              sessions={sessions}
              allFees={fees}
              expenses={expenses}
              tests={tests}
              holidays={holidays}
              commLogs={commLogs}
              settings={settings}
              history={live}
              isOwner={isOwner}
              admin={admin}
              now={now}
              busy={busy}
              connected={attendanceConnected}
              save={save}
              show={show}
              recordActions={recordActions}
              exportCsv={exportCsv}
              manageAccess={() => { if (leave()) manage(); }}
              logout={() => { if (leave()) logout(); }}
              profile={profile}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {MOBILE_NAV.map((id) => {
          const item = NAV_ITEMS.find((x) => x.id === id);
          const Icon = item.icon;
          const showDot =
            (id === "Attendance" && pendingAttToday > 0) ||
            (id === "More" && openEnqCount > 0);
          return (
            <button
              key={id}
              type="button"
              className={page === id || (id === "More" && ["Academics", "Admissions"].includes(page)) ? "active" : ""}
              onClick={() => navigate(id)}
            >
              <Icon />
              <span>{item.short}</span>
              {showDot && <span className="bn-dot" />}
            </button>
          );
        })}
      </nav>

      {/* Global Search Modal */}
      {searchOpen && (
        <GlobalSearch
          students={students}
          fees={fees}
          onClose={() => setSearchOpen(false)}
          onStudent360={(s) => show("Profile", s)}
          onCollectFee={(s) => show("Payment", s)}
          onReceipt={(f) => show("Receipt", f)}
          onAttendance={(batchName) => navigate("Attendance", { batch: batchName || "" })}
        />
      )}

      {toast && <div className="toast" role="status">{toast}</div>}

      {/* Modal Layer */}
      {modal && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setModal(null)}>
          <section
            className={isPaper ? "paperModal" : isWide ? "wideModal" : ""}
            role="dialog"
            aria-label={modalKind}
          >
            <div className="row nop">
              <h2>
                {modalKind === "Student"
                  ? modalItem?._converting
                    ? "Convert enquiry to student"
                    : modalItem
                      ? "Edit student"
                      : "Add student"
                  : modalKind === "Payment"
                    ? "Collect fee"
                    : modalKind === "Profile"
                      ? "Student 360"
                      : modalKind === "Void"
                        ? "Reverse / Void transaction"
                        : modalKind}
              </h2>
              {btn("Close", () => setModal(null), X, "link")}
            </div>

            {modalKind === "Setup" ? (
              <>
                <span className="brandLockup setupLogo" role="img" aria-label="Lakshya" />
                <p><b>Lakshya ERP 2.0</b> — Unified Dusky Glass edition for {settings.instituteName} ({settings.location}).</p>
                <p>Fee cycles follow each student’s exact joining date. A 15 May admission covers 15 May to 14 June and is due 15 June. Attendance never alters tuition fees automatically.</p>
                <p>Exports generate crisp 2× PNG and PDF reports ready for iPhone &amp; WhatsApp. WhatsApp automated sending remains disabled until official Cloud API / OpenWA is configured.</p>
                {admin.sandbox && (
                  <p className="hint"><b>Isolated Sandbox Mode:</b> Running on local storage with synthetic test data. Cannot modify live production student records.</p>
                )}
              </>
            ) : modalKind === "Receipt" ? (
              <Receipt
                e={modalItem}
                s={students.find((x) => x.id === modalItem.student)}
                fees={fees}
                settings={settings}
                del={(entity, e) => isOwner && btn("Void", () => show("Void", e), Ban, "danger-link")}
              />
            ) : modalKind === "Payment" ? (
              <Payment initial={modalItem} students={students} valid={valid} now={now} save={save} busy={busy} />
            ) : modalKind === "Messages" ? (
              <>
                <Messages event={modalItem} students={students} show={show} />
                {recordActions(modalItem.kind, modalItem)}
              </>
            ) : modalKind === "Daily attendance report" ? (
              <DailyAttendanceReport event={modalItem} students={students} connected={attendanceConnected} holidays={holidays} settings={settings} />
            ) : modalKind === "Attendance image" ? (
              <ReportImage
                type="attendance"
                data={{ log: getLog(sessions, modalItem.student, modalItem.period, holidays, settings.excludeHolidays) }}
                student={modalItem.student}
                settings={settings}
              />
            ) : modalKind === "Test image" ? (
              <ReportImage
                type="test"
                data={{
                  event: modalItem.event,
                  summary: results(modalItem.event.scores, modalItem.event.max),
                  trend: testTrendFor(modalItem.student, modalItem.event),
                }}
                student={modalItem.student}
                settings={settings}
              >
                <button type="button" onClick={() => show("Messages", modalItem.event)}>All results</button>
              </ReportImage>
            ) : ["Exam", "Homework"].includes(modalKind) ? (
              <Composer kind={modalKind} students={students} save={save} busy={busy} connected={attendanceConnected} />
            ) : modalKind === "Profile" ? (
              <Student360
                student={students.find((x) => x.id === modalItem.id) || modalItem}
                allFees={fees}
                sessions={sessions}
                tests={tests}
                holidays={holidays}
                excludeHolidays={settings.excludeHolidays !== false}
                studentNotes={studentNotes}
                commLogs={commLogs}
                isOwner={isOwner}
                now={now}
                show={show}
                recordActions={recordActions}
                save={save}
                busy={busy}
                exportCsv={exportCsv}
              />
            ) : modalKind === "Deleted students" ? (
              <>
                <p>Deleted students are hidden from active views. Restore a student to bring back their original ID and linked history.</p>
                {deletedStudents.length
                  ? table(
                      ["Student", "Class", "Action"],
                      deletedStudents.map((s) => [
                        <span><b>{s.name}</b><small>{s.id}</small></span>,
                        `${s.grade || ""} ${s.board || ""}`,
                        btn("Restore", () => show("Restore student", s), RotateCcw, "primary"),
                      ]),
                    )
                  : <div className="hint">No deleted students in archive.</div>}
              </>
            ) : modalKind === "Delete student" ? (
              <>
                <div className="delete-summary">
                  <Trash2 />
                  <div><b>{modalItem.name}</b><small>{modalItem.id}</small></div>
                </div>
                <p>Reversible from Students → Archive. For students who left normally, set a leaving date instead to retain financial &amp; academic history.</p>
                {passwordForm(studentVisibilityEvent(modalItem, true), "Delete student")}
              </>
            ) : modalKind === "Restore student" ? (
              <>
                <p>Restore <b>{modalItem.name}</b> ({modalItem.id}) and all linked history?</p>
                {passwordForm(studentVisibilityEvent(modalItem, false), "Restore student", false)}
              </>
            ) : modalKind === "Delete record" ? (
              <>
                <div className="delete-summary">
                  <Trash2 />
                  <div><b>Delete {modalItem.label}</b><small>{modalItem.description}</small></div>
                </div>
                <p className="hint">Preserved permanently in the owner Activity log.</p>
                {passwordForm({ kind: "Delete", entity: modalItem.entity, target: modalItem.target, student: modalItem.student }, "Delete " + modalItem.label)}
              </>
            ) : modalKind === "Void" ? (
              <>
                <div className="delete-summary">
                  <Ban />
                  <div><b>{modalItem.kind === "Payment" ? `REC-${String(modalItem.seq).padStart(6, "0")}` : modalItem.category}</b><small>{modalItem.name || modalItem.note} · {money(modalItem.amount)}</small></div>
                </div>
                <p>This reverses <b>{money(modalItem.amount)}</b> in reports and recalculates balances while preserving the original transaction permanently in audit history.</p>
                {passwordForm({ kind: "Void", target: modalItem.seq }, "Confirm void / reversal")}
              </>
            ) : modalKind === "Edit record" ? (
              <EditRecord data={modalItem} students={students} now={now} busy={busy} save={save} close={() => setModal(null)} />
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  let v = Object.fromEntries(new FormData(e.currentTarget));
                  for (const k in v) if (typeof v[k] === "string") v[k] = v[k].trim();
                  if (modalKind === "Batch" && names.some((x) => x.toLowerCase() === v.name.toLowerCase())) {
                    return setError("Batch already exists.");
                  }
                  if (modalKind === "Student") {
                    const isEdit = modalItem && !modalItem._converting;
                    v.optIn = v.optIn === "on";
                    v.reviewed = v.reviewed === "on";
                    if (photoDraft) v.photo = photoDraft;
                    v.id = isEdit ? modalItem.id : reservedId;
                    if (isEdit) v = { ...modalItem, ...v };
                    v.deleted = false;
                    v.academicYear = v.academicYear || settings.academicYear;
                    if (modalItem?._converting) v._sourceEnquiryId = modalItem._converting.id;
                  }
                  save({ ...v, kind: modalKind });
                }}
              >
                {modalKind === "Batch" && (
                  <>
                    {field("Batch name", "name", "", "text", { pattern: ".*\\S.*" })}
                    {field("Subject", "subject", "Maths & Science")}
                    {field("Start time", "time", "16:00", "time")}
                  </>
                )}

                {modalKind === "Student" && (
                  <>
                    {field("Student full name", "name", modalItem?.name || "", "text", { pattern: ".*\\S.*" })}
                    <div className="pair">
                      {field("Parent / guardian name", "parent", modalItem?.parent || "", "text", { required: false })}
                      {field("Parent mobile · 10 digits", "phone", modalItem?.phone || "", "tel", { pattern: "[0-9]{10}", required: false })}
                    </div>
                    <div className="pair">
                      <label>
                        Class
                        <select
                          name="grade"
                          required
                          defaultValue={modalItem?.grade || ""}
                          onChange={(e) => {
                            if (!modalItem || modalItem._converting) {
                              const fee = e.currentTarget.form?.elements?.namedItem("fee");
                              if (fee && defaultFees[e.target.value]) fee.value = defaultFees[e.target.value];
                            }
                          }}
                        >
                          <option value="">Choose class</option>
                          {grades.map((g) => <option key={g} value={g}>Class {g}</option>)}
                        </select>
                      </label>
                      {pick("Board", "board", boards, modalItem?.board || "CBSE")}
                    </div>
                    <div className="pair">
                      <label>
                        Batch
                        <select name="batch" defaultValue={modalItem?.batch || names[0] || ""}>
                          <option value="">Unassigned</option>
                          {names.map((n) => <option key={n}>{n}</option>)}
                        </select>
                      </label>
                      {field("School (optional)", "school", modalItem?.school || "", "text", { required: false })}
                    </div>
                    <div className="pair">
                      {field("Joining date", "join", modalItem?.join || now, "date", {
                        max: now,
                        min: "2000-01-01",
                        required: !modalItem?.reference,
                        readOnly: modalItem && !modalItem._converting && fees.some((f) => f.student === modalItem.id && !f.voided),
                      })}
                      {field("Monthly fee ₹", "fee", modalItem?.fee ?? 1200, "number", { min: 0, step: 1 })}
                    </div>
                    {modalItem && !modalItem._converting && (
                      <div className="pair">
                        {field("Leaving date (optional)", "end", modalItem.end || "", "date", { required: false, max: now })}
                        {pick("Status", "status", ["Active", "Inactive", "Graduated", "Archived"], modalItem.status || (modalItem.end ? "Inactive" : "Active"))}
                      </div>
                    )}
                    <label>
                      Student photo (optional, auto-resized)
                      <input
                        type="file"
                        accept="image/*"
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          if (!f) return;
                          try {
                            setPhotoDraft(await resizePhoto(f));
                          } catch {
                            setError("Could not process image.");
                          }
                        }}
                      />
                    </label>
                    <label className="opt">
                      <input type="checkbox" name="optIn" defaultChecked={modalItem?.optIn ?? true} />
                      Parent agreed to WhatsApp receipts, attendance &amp; academic updates
                    </label>
                    {modalItem?.reference && !modalItem._converting && (
                      <div className="hint">
                        <b>Imported tracker reference</b>
                        {field("Confirmed opening paid-through month", "openingThrough", modalItem.openingThrough || "", "month", { required: false, max: now.slice(0, 7) })}
                        <label className="opt">
                          <input type="checkbox" name="reviewed" defaultChecked={modalItem.reviewed} /> Enrollment and opening fee balance verified
                        </label>
                      </div>
                    )}
                  </>
                )}

                {modalKind === "Expense" && (
                  <>
                    {pick("Category", "category", EXPENSE_CATEGORIES, EXPENSE_CATEGORIES[0])}
                    {field("Description", "note", "", "text", { placeholder: "e.g., Monthly rent, worksheets, electricity" })}
                    <div className="pair">
                      {field("Amount ₹", "amount", "", "number", { min: 1, step: 1 })}
                      {pick("Payment method", "mode", PAYMENT_MODES, "UPI")}
                    </div>
                    {field("Expense date", "date", now, "date", { max: now })}
                  </>
                )}

                <button type="submit" className="primary" disabled={busy}>
                  {busy ? "Saving…" : "Save"}
                </button>
              </form>
            )}

            {error && <p className="error" role="alert">{error}</p>}
          </section>
        </div>
      )}
    </div>
  );
}

function EditRecord({ data, students, now, busy, save, close }) {
  const { entity, item, student: studentId } = data;
  const target = entity === "Batch" ? item.name : entity === "Attendance" ? item.date : item.seq;
  const ids = (entity === "Attendance" ? Object.keys(item.marks || {}) : entity === "Exam" ? Object.keys(item.scores || {}) : []).filter(
    (id) => !studentId || id === studentId,
  );
  const studentName = (id) => students.find((s) => s.id === id)?.name || id;
  const [scores, setScores] = useState({ ...(item.scores || {}) });
  const [remarks, setRemarks] = useState({ ...(item.remarks || {}) });
  const [max, setMax] = useState(item.max || 25);

  function submit(e) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.currentTarget));
    let patch = v;
    if (entity === "Attendance") {
      patch = { marks: Object.fromEntries(ids.map((id) => [id, v["mark-" + id]])) };
    }
    if (entity === "Exam") {
      patch = {
        name: v.name,
        date: v.date,
        examType: v.examType || item.examType || "Unit test",
        max: studentId ? item.max : Number(max),
        scores: Object.fromEntries(ids.map((id) => [id, scores[id] ?? ""])),
        remarks: Object.fromEntries(ids.map((id) => [id, remarks[id] || ""])),
      };
    }
    save({ kind: "Edit", entity, target, patch });
  }

  return (
    <form onSubmit={submit}>
      <p className="hint">Original version stays preserved in the owner audit trail.</p>
      {entity === "Batch" && (
        <>
          {field("Batch name", "name", item.name)}
          {field("Subject", "subject", item.subject)}
          {field("Start time", "time", item.time, "time")}
        </>
      )}
      {entity === "Payment" && (
        <>
          <label>
            Student
            <select name="student" defaultValue={item.student}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name} · {s.id}</option>)}
            </select>
          </label>
          {field("First fee cycle", "period", item.period, "month")}
          <div className="pair">
            {field("Months", "count", item.count || 1, "number", { min: 1, max: 12, step: 1 })}
            {field("Amount ₹", "amount", item.amount, "number", { min: 1, step: 1 })}
          </div>
          <div className="pair">
            {field("Discount ₹", "discount", item.discount || 0, "number", { min: 0, step: 1, required: false })}
            {pick("Method", "mode", PAYMENT_MODES, item.mode)}
          </div>
          {field("Received on", "date", item.date, "date", { max: now })}
          {field("Note", "note", item.note || "", "text", { required: false })}
        </>
      )}
      {entity === "Expense" && (
        <>
          {pick("Category", "category", [...new Set([item.category, ...EXPENSE_CATEGORIES].filter(Boolean))], item.category)}
          {field("Description", "note", item.note)}
          <div className="pair">
            {field("Amount ₹", "amount", item.amount, "number", { min: 1, step: 1 })}
            {pick("Method", "mode", PAYMENT_MODES, item.mode)}
          </div>
          {field("Date", "date", item.date, "date", { max: now })}
        </>
      )}
      {entity === "Attendance" && (
        <>
          <h3>{fmt(item.date)}</h3>
          {ids.map((id) => (
            <label key={id}>
              {studentName(id)}
              <select name={"mark-" + id} defaultValue={item.marks[id]}>
                <option value="P">Present</option>
                <option value="A">Absent</option>
                <option value="U">Unmarked</option>
              </select>
            </label>
          ))}
        </>
      )}
      {entity === "Homework" && (
        <>
          {field("Title", "name", item.name)}
          <label>Assignment<textarea name="note" defaultValue={item.note} required rows={4} /></label>
          {field("Due date", "date", item.date, "date")}
        </>
      )}
      {entity === "Exam" && (
        <>
          {field("Test title", "name", item.name)}
          <div className="pair">
            {field("Test date", "date", item.date, "date")}
            {field("Exam type", "examType", item.examType || "Unit test", "text", { required: false })}
          </div>
          <label>
            Maximum marks
            <input type="number" min="1" max="10000" disabled={!!studentId} value={max} onChange={(e) => setMax(e.target.value)} required />
          </label>
          {ids.map((id) => (
            <div key={id} style={{ display: "grid", gap: 6, paddingBottom: 8, borderBottom: "1px solid #ffffff1a" }}>
              <div className="score">
                <b>{studentName(id)}</b>
                <input
                  type="number"
                  min="0"
                  max={max}
                  step=".01"
                  placeholder="—"
                  disabled={scores[id] === "A"}
                  value={scores[id] === "A" ? "" : (scores[id] ?? "")}
                  onChange={(e) => setScores({ ...scores, [id]: e.target.value })}
                />
                <button
                  type="button"
                  className={scores[id] === "A" ? "A" : ""}
                  onClick={() => setScores({ ...scores, [id]: scores[id] === "A" ? "" : "A" })}
                >
                  Absent
                </button>
              </div>
              <input
                placeholder="Teacher remark (optional)"
                value={remarks[id] || ""}
                onChange={(e) => setRemarks({ ...remarks, [id]: e.target.value })}
              />
            </div>
          ))}
        </>
      )}
      <div className="actions">
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
