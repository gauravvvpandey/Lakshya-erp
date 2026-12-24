export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export const money = (x) => {
  const n = Number(x || 0);
  return (n < 0 ? "-₹" : "₹") + Math.abs(Math.round(n)).toLocaleString("en-IN");
};

export const fmt = (d) =>
  d
    ? new Date(d + (d.length === 7 ? "-01" : "") + "T12:00").toLocaleDateString(
        "en-IN",
        d.length === 7
          ? { month: "short", year: "numeric" }
          : { day: "numeric", month: "short", year: "numeric" },
      )
    : "Not recorded";

export const fmtDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString("en-IN", {
        timeZone: "Asia/Kolkata",
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

export function months(m, count = 6) {
  return Array.from({ length: count }, (_, i) => {
    let d = new Date(m + "-01T00:00Z");
    d.setUTCMonth(d.getUTCMonth() + i - (count - 1));
    return d.toISOString().slice(0, 7);
  });
}

export const DEFAULT_SETTINGS = {
  instituteName: "Lakshya Educational Hub",
  shortName: "Lakshya",
  tagline: "A Legacy to Excellence",
  location: "Kim, Surat, Gujarat",
  academicYear: "2026-27",
  academicYears: ["2025-26", "2026-27", "2027-28"],
  excludeHolidays: true,
  receiptTerms: "Fees are non-refundable and non-transferable.",
  monthlyAutoReportNote: "Scheduled for 1st of each month (manual share until WhatsApp API connected).",
  defaultFees: {
    "1": 500, "2": 500, "3": 500, "4": 500, "5": 500, "6": 500,
    "7": 700, "8": 800, "9": 900, "10": 1200, "11": 1500, "12": 1800,
  },
};

export const EXPENSE_CATEGORIES = [
  "Classroom rent",
  "Electricity",
  "Teaching materials",
  "Staff expenses",
  "Marketing",
  "Equipment",
  "Software",
  "Maintenance",
  "Miscellaneous",
];

export const SUBJECTS = [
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

export const SYLLABUS_STATUSES = [
  "Not started",
  "In progress",
  "Completed",
  "Revision pending",
  "Revised",
  "Test completed",
];

export const ENQUIRY_STAGES = [
  "New enquiry",
  "Contacted",
  "Follow-up pending",
  "Demo scheduled",
  "Demo completed",
  "Admission confirmed",
  "Not interested",
];

export const PAYMENT_MODES = ["Cash", "UPI", "Bank", "Other"];

export function derive(history = []) {
  let students = Object.create(null),
    batches = Object.create(null),
    sessions = Object.create(null),
    holidays = Object.create(null),
    reconciliations = Object.create(null),
    syllabusMap = Object.create(null),
    enquiryMap = Object.create(null),
    noteMap = Object.create(null),
    commLogs = [],
    promotions = [],
    settings = { ...DEFAULT_SETTINGS },
    fees = [],
    expenses = [],
    tests = [],
    hw = [],
    voids = new Set(),
    voidDetails = Object.create(null);

  for (const e of history) {
    if (e?.kind === "Void" && e.target !== undefined) {
      voids.add(e.target);
      voidDetails[e.target] = { reason: e.reason || "", recordedBy: e.recordedBy, stamp: e.stamp };
    }
  }

  history.forEach((raw, i) => {
    if (!raw || typeof raw !== "object") return;
    const e = { ...raw, seq: i + 1 };

    if (e.kind === "Edit") {
      const { entity, target, patch } = e;
      if (entity === "Batch" && batches[target]) {
        const old = batches[target];
        delete batches[target];
        batches[patch.name] = { ...old, ...patch };
        for (const id of Object.keys(students)) {
          if (students[id].batch === target) students[id] = { ...students[id], batch: patch.name };
        }
      }
      if (entity === "Attendance" && sessions[target]) {
        sessions[target] = {
          ...sessions[target],
          marks: { ...sessions[target].marks, ...patch.marks },
          editedAt: e.stamp,
          editedBy: e.recordedBy,
        };
      }
      const revise = (list) =>
        list.map((r) =>
          r.seq === target
            ? {
                ...r,
                ...patch,
                ...(entity === "Exam" ? { scores: { ...r.scores, ...patch.scores } } : {}),
                editedAt: e.stamp,
                editedBy: e.recordedBy,
              }
            : r,
        );
      if (entity === "Payment") fees = revise(fees);
      if (entity === "Expense") expenses = revise(expenses);
      if (entity === "Exam") tests = revise(tests);
      if (entity === "Homework") hw = revise(hw);
      return;
    }

    if (e.kind === "Delete") {
      const { entity, target, student } = e;
      if (entity === "Batch") {
        delete batches[target];
        for (const id of Object.keys(students)) {
          if (students[id].batch === target) students[id] = { ...students[id], batch: "" };
        }
      }
      if (entity === "Holiday") delete holidays[target];
      if (entity === "Syllabus" && syllabusMap[target]) delete syllabusMap[target];
      if (entity === "Enquiry" && enquiryMap[target]) delete enquiryMap[target];
      if (entity === "StudentNote" && noteMap[target]) delete noteMap[target];
      if (entity === "Attendance") {
        if (!student) delete sessions[target];
        else if (sessions[target]) {
          const marks = { ...sessions[target].marks },
            delivery = { ...sessions[target].delivery };
          delete marks[student];
          delete delivery[student];
          if (!Object.keys(marks).length) delete sessions[target];
          else sessions[target] = { ...sessions[target], marks, delivery };
        }
      }
      if (entity === "Payment") fees = fees.filter((f) => f.seq !== target);
      if (entity === "Expense") expenses = expenses.filter((f) => f.seq !== target);
      if (entity === "Exam") {
        if (!student) tests = tests.filter((f) => f.seq !== target);
        else
          tests = tests.flatMap((f) => {
            if (f.seq !== target) return [f];
            const scores = { ...f.scores },
              delivery = { ...f.delivery };
            delete scores[student];
            delete delivery[student];
            const ids = (f.ids || Object.keys(f.scores)).filter((id) => id !== student);
            return ids.length ? [{ ...f, scores, delivery, ids }] : [];
          });
      }
      if (entity === "Homework") hw = hw.filter((f) => f.seq !== target);
      return;
    }

    if (e.kind === "Student") students[e.id] = e;
    if (e.kind === "RosterImport") {
      for (const student of e.students || []) students[student.id] = { ...student, seq: e.seq };
    }
    if (e.kind === "Batch") batches[e.name] = e;
    if (e.kind === "Attendance") {
      sessions[e.date] = {
        ...sessions[e.date],
        ...e,
        marks: { ...sessions[e.date]?.marks, ...e.marks },
        delivery: { ...sessions[e.date]?.delivery, ...e.delivery },
      };
    }
    if (e.kind === "Payment") {
      fees.push({
        ...e,
        voided: voids.has(e.seq),
        voidInfo: voidDetails[e.seq] || null,
      });
    }
    if (e.kind === "Expense") {
      // Preserve voided expenses in allExpenses while excluding from active expenses totals.
      expenses.push({
        ...e,
        voided: voids.has(e.seq),
        voidInfo: voidDetails[e.seq] || null,
      });
    }
    if (e.kind === "Exam") tests.push(e);
    if (e.kind === "Homework") hw.push(e);
    if (e.kind === "Holiday") {
      if (e.active === false) delete holidays[e.date];
      else holidays[e.date] = e;
    }
    if (e.kind === "Reconcile" && e.target !== undefined) {
      reconciliations[e.target] = {
        status: e.status || "Confirmed",
        ref: e.ref || "",
        note: e.note || "",
        recordedBy: e.recordedBy,
        stamp: e.stamp,
        seq: e.seq,
      };
    }
    if (e.kind === "Syllabus" && e.id) {
      if (e.deleted) delete syllabusMap[e.id];
      else syllabusMap[e.id] = { ...(syllabusMap[e.id] || {}), ...e };
    }
    if (e.kind === "Enquiry" && e.id) {
      if (e.deleted) delete enquiryMap[e.id];
      else enquiryMap[e.id] = { ...(enquiryMap[e.id] || {}), ...e };
    }
    if (e.kind === "StudentNote" && e.id) {
      if (e.deleted) delete noteMap[e.id];
      else noteMap[e.id] = e;
    }
    if (e.kind === "CommLog") commLogs.push(e);
    if (e.kind === "Promotion") promotions.push(e);
    if (e.kind === "Settings") {
      settings = {
        ...settings,
        ...e.values,
        defaultFees: { ...settings.defaultFees, ...(e.values?.defaultFees || {}) },
      };
    }
  });

  // Attach latest reconciliation status to every payment entry.
  fees = fees.map((f) => ({
    ...f,
    reconciliation: reconciliations[f.seq] || { status: "Unreconciled", ref: "", note: "" },
  }));

  const allExpenses = expenses;
  const activeExpenses = expenses.filter((x) => !x.voided);

  const allStudents = Object.values(students);
  const deletedStudents = allStudents.filter((s) => s.deleted === true);
  const deleted = new Set(deletedStudents.map((s) => s.id));

  let visibleFees = fees;
  let visibleSessions = sessions;
  let visibleTests = tests;
  let visibleHw = hw;

  if (deleted.size) {
    visibleFees = fees.filter((f) => !deleted.has(f.student));
    visibleSessions = Object.fromEntries(
      Object.entries(sessions).flatMap(([date, e]) => {
        const marks = Object.fromEntries(
          Object.entries(e.marks || {}).filter(([id]) => !deleted.has(id)),
        );
        if (!Object.keys(marks).length) return [];
        const delivery =
          e.delivery &&
          Object.fromEntries(
            Object.entries(e.delivery).filter(([id]) => !deleted.has(id)),
          );
        return [[date, { ...e, marks, ...(delivery ? { delivery } : {}) }]];
      }),
    );
    const visibleAssignments = (list) =>
      list.flatMap((e) => {
        const oldIds = e.ids || (e.scores ? Object.keys(e.scores) : null);
        if (!oldIds) return [e];
        const ids = oldIds.filter((id) => !deleted.has(id));
        if (oldIds.length && !ids.length) return [];
        const scores =
          e.scores &&
          Object.fromEntries(
            Object.entries(e.scores).filter(([id]) => !deleted.has(id)),
          );
        const delivery =
          e.delivery &&
          Object.fromEntries(
            Object.entries(e.delivery).filter(([id]) => !deleted.has(id)),
          );
        return [
          {
            ...e,
            ids,
            ...(scores ? { scores } : {}),
            ...(delivery ? { delivery } : {}),
          },
        ];
      });
    visibleTests = visibleAssignments(tests);
    visibleHw = visibleAssignments(hw);
  }

  return {
    reservedId: nextStudentId(
      allStudents,
      history.filter((e) => e?.kind === "ReservedId"),
    ),
    students: allStudents.filter((s) => !deleted.has(s.id)),
    deletedStudents,
    batches: Object.values(batches),
    sessions: visibleSessions,
    fees: visibleFees,
    expenses: activeExpenses,
    allExpenses,
    tests: visibleTests,
    hw: visibleHw,
    holidays: Object.values(holidays).sort((a, b) => a.date.localeCompare(b.date)),
    reconciliations,
    syllabus: Object.values(syllabusMap),
    enquiries: Object.values(enquiryMap).sort((a, b) =>
      (b.enquiryDate || "").localeCompare(a.enquiryDate || ""),
    ),
    studentNotes: Object.values(noteMap).sort((a, b) =>
      (b.date || b.stamp || "").localeCompare(a.date || a.stamp || ""),
    ),
    commLogs: commLogs.slice().reverse(),
    promotions: promotions.slice().reverse(),
    settings,
  };
}

export function nextStudentId(visible, deleted = []) {
  const max = [...visible, ...deleted].reduce((n, s) => {
    const match = /^SB(\d+)$/.exec(s?.id || "");
    return match ? Math.max(n, Number(match[1])) : n;
  }, 0);
  return "SB" + String(max + 1).padStart(4, "0");
}

export function nextPrefixedId(prefix, items = []) {
  const re = new RegExp(`^${prefix}(\\d+)$`);
  const max = items.reduce((n, item) => {
    const match = re.exec(item?.id || "");
    return match ? Math.max(n, Number(match[1])) : n;
  }, 0);
  return prefix + String(max + 1).padStart(4, "0");
}

export function studentVisibilityEvent(student, deleting) {
  const {
    seq,
    stamp,
    recordedBy,
    recordAction,
    deleted,
    mutationId,
    mutationHash,
    mutationSlot,
    ...fields
  } = student;
  return {
    ...fields,
    kind: "Student",
    deleted: deleting,
    recordAction: deleting ? "Deleted student" : "Restored student",
  };
}

// Preserve stable record references while returning only the current operational
// state to the secondary admin; historical versions and audit data stay server-side.
export function operationalHistory(history) {
  const view = derive(history);
  const rows = history.map(() => ({ kind: "Hidden" }));
  const active = [
    ...view.students,
    ...view.batches,
    ...Object.values(view.sessions),
    ...view.fees.filter((f) => !f.voided),
    ...view.expenses,
    ...view.tests,
    ...view.hw,
    ...view.holidays,
    ...view.syllabus,
    ...view.enquiries,
    ...view.studentNotes,
    ...view.commLogs,
  ];
  for (const row of active) {
    const {
      seq,
      recordedBy,
      recordAction,
      stamp,
      deleted,
      reason,
      mutationId,
      mutationHash,
      mutationSlot,
      voided,
      voidInfo,
      reconciliation,
      editedAt,
      editedBy,
      ...fields
    } = row;
    if (seq && row.kind === "Student" && history[seq - 1]?.kind === "RosterImport") {
      if (rows[seq - 1].kind !== "RosterImport") {
        rows[seq - 1] = { kind: "RosterImport", students: [] };
      }
      rows[seq - 1].students.push(fields);
    } else if (seq) rows[seq - 1] = fields;
  }
  // Preserve latest reconciliation markers and settings for operational accuracy
  for (const rec of Object.values(view.reconciliations)) {
    if (rec.seq && rows[rec.seq - 1]) {
      rows[rec.seq - 1] = {
        kind: "Reconcile",
        target: history[rec.seq - 1]?.target,
        status: rec.status,
        ref: rec.ref,
        note: rec.note,
      };
    }
  }
  history.forEach((h, idx) => {
    if (h?.kind === "Settings") rows[idx] = { kind: "Settings", values: h.values };
  });
  const max = [...view.students, ...view.deletedStudents].reduce(
    (n, s) => Math.max(n, Number(/^SB(\d+)$/.exec(s.id)?.[1] || 0)),
    0,
  );
  const spare = rows.findIndex((e) => e.kind === "Hidden");
  if (spare !== -1 && max) {
    rows[spare] = { kind: "ReservedId", id: "SB" + String(max).padStart(4, "0") };
  }
  return rows;
}
