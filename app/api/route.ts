export const dynamic = "force-dynamic";
export const maxDuration = 120;

import { access } from "../../db/schema";
import { getDb, storageMode } from "../../db";
import { and, eq, lt, or, sql } from "drizzle-orm";
import { session, config, matches } from "../access";
import { recordsFor, activeIO } from "../../lib/record-storage";
import { createHash } from "node:crypto";
import { after } from "next/server";
import {
  audience,
  results,
  boards,
  grades,
  groupName,
} from "../cycles";
import {
  derive,
  today,
  operationalHistory,
  studentVisibilityEvent,
  SYLLABUS_STATUSES,
  ENQUIRY_STAGES,
  PAYMENT_MODES,
} from "../data";
import { plan, paidThrough, allocations, periodPaid } from "../payment-plan";

const env = process.env;

const ready = () => {
  if (env.LAKSHYA_OPENWA_ENABLED !== "true" || !env.OPENWA_API_KEY || !env.OPENWA_BASE_URL) return false;
  try {
    const url = new URL(env.OPENWA_BASE_URL);
    return url.protocol === "https:" && !url.username && !url.password && !url.search && !url.hash;
  } catch {
    return false;
  }
};

const statusPath = (owner: string, seq: number) =>
  "lakshya-wa-status-v1/" + createHash("sha256").update(owner).digest("hex") + "/" + seq + ".json";

const isValidDate = (v: any) =>
  typeof v === "string" &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;

const isValidMonth = (v: any) => typeof v === "string" && /^\d{4}-(0[1-9]|1[012])$/.test(v);
const isNonEmpty = (v: any, max = 500) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const isPosInt = (v: any) => Number.isSafeInteger(+v) && +v > 0;
const isSafeMode = (v: any) => PAYMENT_MODES.includes(v);

async function historyFor(owner: string) {
  const history = (await recordsFor(owner).latest()) || [];
  // Only check side-channel delivery status for unconfirmed attendance alerts.
  const io = activeIO();
  return Promise.all(
    history.map(async (e: any, i: number) => {
      if (e?.kind !== "Attendance" || !Object.values(e.delivery || {}).includes("Unconfirmed")) return e;
      const statuses = await io.read(statusPath(owner, i + 1)).catch(() => null);
      return statuses ? { ...e, delivery: { ...e.delivery, ...statuses } } : e;
    }),
  );
}

async function getRegister(req: Request) {
  const admin = await session(req);
  const owner = admin?.owner;
  if (!owner) return new Response(null, { status: 401 });
  const history = await historyFor(owner);
  return Response.json(admin.slot === 0 ? history : operationalHistory(history), {
    headers: {
      "Cache-Control": "private, no-store",
      "X-Messaging": ready() ? "ready" : "offline",
      "X-Storage-Mode": storageMode(),
    },
  });
}

function parentNumber(value: any) {
  const phone = String(value || "").replace(/\D/g, "");
  return /^[6-9]\d{9}$/.test(phone) ? "91" + phone : /^91[6-9]\d{9}$/.test(phone) ? phone : "";
}

async function send(student: any, event: any) {
  const phone = parentNumber(student.phone);
  if (!phone || !student.optIn || !ready()) return "Not sent";
  try {
    const url = new URL(env.OPENWA_BASE_URL!);
    url.pathname = url.pathname.replace(/\/$/, "") + "/api/messages/sendText";
    const response = await fetch(url, {
      method: "POST",
      redirect: "error",
      headers: { "X-API-Key": env.OPENWA_API_KEY!, "Content-Type": "application/json" },
      body: JSON.stringify({
        to: phone + "@c.us",
        content:
          "Dear Parent, " +
          student.name +
          " was marked absent from Lakshya Educational Hub on " +
          event.date +
          ". Please let us know the reason for the absence. Thank you. — Lakshya Educational Hub",
      }),
      signal: AbortSignal.timeout(8000),
    });
    const answer = await response.json().catch(() => null);
    if (response.ok && answer?.success === true && typeof answer.data === "string" && answer.data.length > 0) {
      return "Accepted";
    }
    return answer?.outcome === "not_sent" || answer?.error?.outcome === "not_sent" ? "Failed" : "Unconfirmed";
  } catch {
    return "Unconfirmed";
  }
}

const ALLOWED_KINDS = [
  "Student",
  "Batch",
  "Attendance",
  "Payment",
  "Expense",
  "Exam",
  "Homework",
  "Void",
  "Delete",
  "Edit",
  "Holiday",
  "Reconcile",
  "Syllabus",
  "Enquiry",
  "CommLog",
  "StudentNote",
  "Settings",
  "Promotion",
];

async function verifyOwnerPassword(password: any) {
  if (typeof password !== "string" || !password) {
    return Response.json({ error: "Enter your owner password." }, { status: 403 });
  }
  const state = await config();
  if (!state) return Response.json({ error: "Account configuration unavailable." }, { status: 400 });
  const now = Date.now();
  const allowed = await (await getDb())
    .update(access)
    .set({
      attempts: sql`case when "reset" <= ${now} then 1 else "attempts"+1 end`,
      reset: sql`case when "reset" <= ${now} then ${now + 600000} else "reset" end`,
    })
    .where(and(eq(access.id, 1), or(lt(access.attempts, 8), lt(access.reset, now))))
    .returning({ id: access.id });
  if (!allowed.length) {
    return Response.json({ error: "Too many attempts. Try again in 10 minutes." }, { status: 429 });
  }
  if (!(await matches(JSON.parse(state.accounts)[0], password))) {
    return Response.json({ error: "Incorrect owner password." }, { status: 403 });
  }
  await (await getDb()).update(access).set({ attempts: 0 }).where(eq(access.id, 1));
  return null;
}

async function saveRegister(req: Request) {
  const admin = await session(req);
  const owner = admin?.owner;
  if (!owner || req.headers.get("x-lakshya") !== "1" || req.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  const payload = (await req.json().catch(() => null)) as any;
  if (!payload) return new Response(null, { status: 400 });

  let { seq, event } = payload;
  const mutationId =
    typeof payload.mutationId === "string" && /^[a-f0-9-]{36}$/.test(payload.mutationId)
      ? payload.mutationId
      : null;
  if (payload.mutationId !== undefined && !mutationId) {
    return Response.json({ error: "Invalid save identifier. Reload and try again." }, { status: 400 });
  }
  const password = payload.password;
  const allowDuplicate = payload.allowDuplicate === true;
  const invalid = (error = "Check the record details before saving.") => Response.json({ error }, { status: 400 });

  if (
    !event ||
    typeof event !== "object" ||
    !Number.isSafeInteger(seq) ||
    seq < 1 ||
    !ALLOWED_KINDS.includes(event.kind) ||
    JSON.stringify(event).length > 150000
  ) {
    return invalid();
  }

  const history = await historyFor(owner);
  const mutationHash = mutationId
    ? createHash("sha256").update(JSON.stringify(event)).digest("hex")
    : null;

  const responseFor = (saved: any, index: number, full: any[], duplicate = false) => {
    const visible = admin.slot === 0 ? full : operationalHistory(full);
    const record = admin.slot === 0 ? saved : visible[index] || { kind: "Hidden" };
    return Response.json(
      {
        saved: true,
        seq: index + 1,
        event: record,
        history: visible,
        duplicate,
      },
      { headers: { "Cache-Control": "private, no-store", "X-Storage-Mode": storageMode() } },
    );
  };

  if (mutationId) {
    const index = history.findIndex((e: any) => e?.mutationId === mutationId);
    if (index >= 0) {
      const prior: any = history[index];
      if (prior.mutationHash !== mutationHash || prior.mutationSlot !== admin.slot) {
        return Response.json(
          { error: "Save identifier already used. Refresh before retrying." },
          { status: 409 },
        );
      }
      return responseFor(prior, index, history, true);
    }
  }

  if (seq !== history.length + 1) {
    return Response.json(
      {
        error: "Records changed in another session. Your view has been refreshed — please check and try again.",
        latestHistory: admin.slot === 0 ? history : operationalHistory(history),
      },
      { status: 409 },
    );
  }

  const {
    students,
    deletedStudents,
    batches,
    fees,
    expenses,
    sessions,
    tests,
    hw,
    holidays,
    syllabus,
    enquiries,
    studentNotes,
  } = derive(history) as any;

  const oldStudent = [...students, ...deletedStudents].find((s: any) => s.id === event.id);
  const visibilityChange =
    event.kind === "Student" &&
    (event.deleted === true ||
      oldStudent?.deleted === true ||
      /Deleted student|Restored student/i.test(String(event.recordAction || "")));
  const destructive = visibilityChange || ["Delete", "Void"].includes(event.kind);

  if (destructive) {
    if (admin.slot !== 0) {
      return Response.json({ error: "Only the owner can delete, void, or restore records." }, { status: 403 });
    }
    const authError = await verifyOwnerPassword(password);
    if (authError) return authError;
  }

  if (["Settings", "Promotion"].includes(event.kind) && admin.slot !== 0) {
    return Response.json({ error: "Only the owner can update institute settings or run promotions." }, { status: 403 });
  }

  // Never accept caller-provided audit identity or internal markers.
  delete event.recordedBy;
  delete event.stamp;
  delete event.seq;
  delete event.password;
  delete event.recordAction;
  delete event.mutationId;
  delete event.mutationHash;
  delete event.mutationSlot;

  if (event.kind === "Student") {
    if (visibilityChange) {
      if (!oldStudent || typeof event.deleted !== "boolean" || !!oldStudent.deleted === event.deleted) {
        return invalid();
      }
      event = {
        ...studentVisibilityEvent(oldStudent, event.deleted),
        reason: typeof event.reason === "string" ? event.reason.slice(0, 500) : "",
      };
    } else {
      if (!/^SB\d+$/.test(event.id) || typeof event.name !== "string" || !event.name.trim()) return invalid();
      if (event.join && !isValidDate(event.join)) return invalid("Check the joining date.");
      if (event.end && (!isValidDate(event.end) || (event.join && event.end < event.join))) {
        return invalid("Check the leaving date.");
      }
      if (oldStudent) {
        const linked = fees.filter((f: any) => f.student === event.id && !f.voided);
        if (linked.length && oldStudent.join !== event.join) {
          return invalid("Joining date cannot change while fee records exist.");
        }
        if (
          event.fee !== undefined &&
          (!Number.isSafeInteger(+event.fee) ||
            +event.fee < 0 ||
            linked.some((f: any) =>
              allocations(f).some(
                (a: any) => periodPaid({ ...oldStudent, openingThrough: "" }, linked, a.period) > +event.fee,
              ),
            ))
        ) {
          return invalid("Monthly fee cannot be lower than a recorded cycle payment.");
        }
      }
      if (oldStudent?.rosterFrom) event.rosterFrom = oldStudent.rosterFrom;
      if (oldStudent?.reference) {
        event.reference = true;
        event.reviewed = event.reviewed === true;
        if (event.reviewed && (!event.join || !(Number(event.fee) > 0))) {
          return invalid("Confirm joining date and monthly fee before marking reviewed.");
        }
        if (
          event.openingThrough &&
          (!isValidMonth(event.openingThrough) ||
            event.openingThrough < event.join.slice(0, 7) ||
            event.openingThrough > today().slice(0, 7))
        ) {
          return invalid("Check the confirmed opening paid-through month.");
        }
      }
      if (event.photo && (typeof event.photo !== "string" || event.photo.length > 65000 || !event.photo.startsWith("data:image/"))) {
        return invalid("Student photograph is too large or invalid.");
      }
      event.fee = Number(event.fee || 0);
      event.deleted = false;
      event.status = event.end ? (event.status || "Inactive") : event.status || "Active";
      event.recordAction = oldStudent ? "Edited student" : "Added student";
    }
  }

  if (event.kind === "Batch") {
    if (
      typeof event.name !== "string" ||
      !event.name.trim() ||
      ["__proto__", "constructor", "prototype"].includes(event.name) ||
      batches.some((b: any) => b.name.toLowerCase() === event.name.trim().toLowerCase())
    ) {
      return invalid("Enter a unique batch name.");
    }
    event.name = event.name.trim();
    event.subject = String(event.subject || "General").trim().slice(0, 120);
    event.time = /^([01]\d|2[0-3]):[0-5]\d$/.test(event.time) ? event.time : "16:00";
    event.recordAction = "Added batch";
  }

  if (event.kind === "Holiday") {
    if (!isValidDate(event.date)) return invalid("Enter a valid holiday date.");
    if (event.active === false) {
      event = { kind: "Holiday", date: event.date, active: false, recordAction: "Removed holiday" };
    } else {
      if (!isNonEmpty(event.name, 120)) return invalid("Enter a holiday title.");
      event = {
        kind: "Holiday",
        date: event.date,
        name: event.name.trim(),
        note: String(event.note || "").trim().slice(0, 300),
        active: true,
        recordAction: "Added holiday",
      };
    }
  }

  if (event.kind === "Reconcile") {
    const pay = fees.find((f: any) => f.seq === event.target && !f.voided);
    if (!pay) return invalid("Payment record not found or already voided.");
    if (!["Confirmed", "Unreconciled", "Disputed"].includes(event.status)) return invalid("Invalid reconciliation status.");
    event = {
      kind: "Reconcile",
      target: pay.seq,
      name: `REC-${String(pay.seq).padStart(6, "0")} · ${pay.name}`,
      status: event.status,
      ref: String(event.ref || "").trim().slice(0, 100),
      note: String(event.note || "").trim().slice(0, 300),
      recordAction: `Reconciled payment (${event.status})`,
    };
  }

  if (event.kind === "Syllabus") {
    if (event.deleted === true) {
      if (!syllabus.some((x: any) => x.id === event.id)) return invalid("Chapter not found.");
      event = { kind: "Syllabus", id: event.id, deleted: true, recordAction: "Removed syllabus chapter" };
    } else {
      if (!/^SY\d+$/.test(event.id || "") || !boards.includes(event.board) || !grades.includes(event.grade) || !isNonEmpty(event.subject, 80) || !isNonEmpty(event.chapter, 160)) {
        return invalid("Check syllabus board, class, subject and chapter.");
      }
      if (!SYLLABUS_STATUSES.includes(event.status)) return invalid("Invalid syllabus status.");
      event = {
        kind: "Syllabus",
        id: event.id,
        board: event.board,
        grade: event.grade,
        subject: event.subject.trim(),
        batch: String(event.batch || "").trim().slice(0, 100),
        chapter: event.chapter.trim(),
        topic: String(event.topic || "").trim().slice(0, 200),
        status: event.status,
        plannedDate: event.plannedDate && isValidDate(event.plannedDate) ? event.plannedDate : "",
        actualDate: event.actualDate && isValidDate(event.actualDate) ? event.actualDate : "",
        notes: String(event.notes || "").trim().slice(0, 500),
        recordAction: syllabus.some((x: any) => x.id === event.id) ? "Updated syllabus" : "Added syllabus chapter",
      };
    }
  }

  if (event.kind === "Enquiry") {
    if (event.deleted === true) {
      if (!enquiries.some((x: any) => x.id === event.id)) return invalid("Enquiry not found.");
      event = { kind: "Enquiry", id: event.id, deleted: true, recordAction: "Removed enquiry" };
    } else {
      if (!/^ENQ\d+$/.test(event.id || "") || !isNonEmpty(event.name, 120)) {
        return invalid("Enter student name for the enquiry.");
      }
      if (!ENQUIRY_STAGES.includes(event.stage)) return invalid("Invalid enquiry stage.");
      if (event.enquiryDate && !isValidDate(event.enquiryDate)) return invalid("Check the enquiry date.");
      if (event.followUpDate && !isValidDate(event.followUpDate)) return invalid("Check the follow-up date.");
      event = {
        kind: "Enquiry",
        id: event.id,
        name: event.name.trim(),
        parent: String(event.parent || "").trim().slice(0, 120),
        phone: String(event.phone || "").replace(/\D/g, "").slice(0, 12),
        grade: event.grade && grades.includes(String(event.grade)) ? String(event.grade) : "",
        board: event.board && boards.includes(event.board) ? event.board : "CBSE",
        school: String(event.school || "").trim().slice(0, 140),
        enquiryDate: event.enquiryDate || today(),
        source: String(event.source || "Walk-in").trim().slice(0, 60),
        proposedFee: Number(event.proposedFee) >= 0 ? Math.round(Number(event.proposedFee)) : 0,
        followUpDate: event.followUpDate || "",
        stage: event.stage,
        notes: String(event.notes || "").trim().slice(0, 600),
        convertedStudentId: event.convertedStudentId || "",
        recordAction: enquiries.some((x: any) => x.id === event.id) ? "Updated enquiry" : "Added enquiry",
      };
    }
  }

  if (event.kind === "StudentNote") {
    if (event.deleted === true) {
      if (!studentNotes.some((x: any) => x.id === event.id)) return invalid("Note not found.");
      event = { kind: "StudentNote", id: event.id, deleted: true, recordAction: "Removed student note" };
    } else {
      if (!/^NT\d+$/.test(event.id || "") || !students.some((s: any) => s.id === event.studentId) || !isNonEmpty(event.note, 800)) {
        return invalid("Select a valid student and enter note text.");
      }
      event = {
        kind: "StudentNote",
        id: event.id,
        studentId: event.studentId,
        category: ["Note", "Remark", "Document"].includes(event.category) ? event.category : "Note",
        docTitle: String(event.docTitle || "").trim().slice(0, 120),
        docRef: String(event.docRef || "").trim().slice(0, 240),
        note: event.note.trim(),
        date: isValidDate(event.date) ? event.date : today(),
        recordAction: "Added student " + String(event.category || "note").toLowerCase(),
      };
    }
  }

  if (event.kind === "CommLog") {
    if (!/^CM\d+$/.test(event.id || "") || !isNonEmpty(event.message, 2000)) {
      return invalid("Enter a valid communication message.");
    }
    const allowedStatuses = ["Pending", "Ready to share", "Sent", "Failed", "Delivered"];
    const status = event.status === "Delivered" ? "Pending" : allowedStatuses.includes(event.status) ? event.status : "Ready to share";
    event = {
      kind: "CommLog",
      id: event.id,
      studentId: String(event.studentId || ""),
      recipientName: String(event.recipientName || "").trim().slice(0, 120),
      phone: String(event.phone || "").replace(/\D/g, "").slice(0, 12),
      category: String(event.category || "Announcement").trim().slice(0, 60),
      channel: String(event.channel || "WhatsApp (manual)").trim().slice(0, 60),
      templateKey: String(event.templateKey || "").trim().slice(0, 60),
      message: event.message.trim(),
      status,
      refDate: today(),
      recordAction: "Logged communication",
    };
  }

  if (event.kind === "Settings") {
    if (!event.values || typeof event.values !== "object") return invalid("Invalid settings payload.");
    const v = event.values;
    event = {
      kind: "Settings",
      values: {
        ...(isNonEmpty(v.instituteName, 100) ? { instituteName: v.instituteName.trim() } : {}),
        ...(isNonEmpty(v.shortName, 40) ? { shortName: v.shortName.trim() } : {}),
        ...(typeof v.tagline === "string" ? { tagline: v.tagline.trim().slice(0, 100) } : {}),
        ...(typeof v.location === "string" ? { location: v.location.trim().slice(0, 140) } : {}),
        ...(typeof v.academicYear === "string" ? { academicYear: v.academicYear.trim().slice(0, 20) } : {}),
        ...(Array.isArray(v.academicYears)
          ? { academicYears: v.academicYears.map((y: any) => String(y).trim()).filter(Boolean).slice(0, 12) }
          : {}),
        ...(typeof v.excludeHolidays === "boolean" ? { excludeHolidays: v.excludeHolidays } : {}),
        ...(typeof v.receiptTerms === "string" ? { receiptTerms: v.receiptTerms.trim().slice(0, 240) } : {}),
        ...(v.defaultFees && typeof v.defaultFees === "object" ? { defaultFees: v.defaultFees } : {}),
      },
      recordAction: "Updated institute settings",
    };
  }

  if (event.kind === "Promotion") {
    if (!Array.isArray(event.changes) || !event.changes.length) return invalid("Select at least one student to promote or update.");
    event = {
      kind: "Promotion",
      academicYear: String(event.academicYear || "").slice(0, 20),
      changes: event.changes.slice(0, 300),
      name: `${event.changes.length} students updated (${event.academicYear || "year transition"})`,
      recordAction: "Academic year transition",
    };
  }

  if (event.kind === "Expense") {
    if (!isNonEmpty(event.category, 80) || !isNonEmpty(event.note, 300) || !isPosInt(event.amount) || !isSafeMode(event.mode) || !isValidDate(event.date) || event.date > today()) {
      return invalid("Check the expense category, description, amount, method and date.");
    }
    event = {
      kind: "Expense",
      category: event.category.trim(),
      note: event.note.trim(),
      amount: +event.amount,
      mode: event.mode,
      date: event.date,
      recordAction: "Recorded expense",
    };
  }

  if (event.kind === "Delete") {
    const { entity, target, student: studentId } = event;
    let item: any;
    if (entity === "Batch") item = batches.find((x: any) => x.name === target);
    if (entity === "Attendance") item = Object.hasOwn(sessions, target) ? sessions[target] : null;
    if (entity === "Payment") item = fees.find((x: any) => x.seq === target && !x.voided);
    if (entity === "Expense") item = expenses.find((x: any) => x.seq === target);
    if (entity === "Exam") item = tests.find((x: any) => x.seq === target);
    if (entity === "Homework") item = hw.find((x: any) => x.seq === target);
    if (entity === "Holiday") item = holidays.find((x: any) => x.date === target);
    if (
      !item ||
      (studentId &&
        !(
          (entity === "Attendance" && item.marks?.[studentId]) ||
          (entity === "Exam" && Object.hasOwn(item.scores || {}, studentId))
        ))
    ) {
      return invalid();
    }
    const label =
      {
        Batch: "batch",
        Attendance: studentId ? "attendance mark" : "attendance register",
        Payment: "fee record",
        Expense: "expense",
        Exam: studentId ? "test result" : "test",
        Homework: "homework",
        Holiday: "holiday",
      }[entity as string] || entity;
    event = {
      kind: "Delete",
      entity,
      target,
      ...(studentId ? { student: studentId } : {}),
      recordAction: "Deleted " + label,
      name: [item.name || item.note || item.date, studentId].filter(Boolean).join(" · "),
      reason: typeof event.reason === "string" ? event.reason.slice(0, 500) : "",
    };
  }

  if (event.kind === "Edit") {
    const { entity, target, patch: p } = event;
    if (!p || typeof p !== "object") return invalid();
    let item: any;
    let patch: any;
    if (entity === "Batch") {
      item = batches.find((b: any) => b.name === target);
      if (
        !item ||
        !isNonEmpty(p.name) ||
        ["__proto__", "constructor", "prototype"].includes(p.name) ||
        !isNonEmpty(p.subject) ||
        !/^([01]\d|2[0-3]):[0-5]\d$/.test(p.time) ||
        batches.some((b: any) => b.name !== target && b.name.toLowerCase() === p.name.toLowerCase())
      ) {
        return invalid("Enter a unique batch name, subject and start time.");
      }
      patch = { name: p.name.trim(), subject: p.subject.trim(), time: p.time };
    }
    if (entity === "Payment") {
      item = fees.find((f: any) => f.seq === target && !f.voided);
      const s = students.find((x: any) => x.id === p.student);
      const previous = fees.filter((f: any) => f.seq !== target && !f.voided);
      const disc = Number(p.discount || 0);
      const computed = plan(s, previous, p.period, Number(p.count || 1), Number(p.amount), disc);
      if (!item || !s || !computed?.valid || !isValidDate(p.date) || p.date > today() || !isSafeMode(p.mode)) {
        return invalid("Check the student, first fee cycle, months, amount, discount, date and payment mode.");
      }
      const info = {
        ...computed.info,
        till:
          s.reference && !s.reviewed
            ? ""
            : paidThrough(s, [...previous, { student: s.id, allocations: computed.allocations }]),
      };
      patch = {
        student: s.id,
        name: s.name,
        group: groupName(s),
        period: p.period,
        count: Number(p.count || 1),
        amount: +p.amount,
        ...(disc > 0 ? { discount: disc } : { discount: 0 }),
        ...(typeof p.note === "string" ? { note: p.note.trim().slice(0, 300) } : {}),
        date: p.date,
        mode: p.mode,
        brand: "Lakshya",
        allocations: computed.allocations,
        info,
      };
    }
    if (entity === "Expense") {
      item = expenses.find((x: any) => x.seq === target);
      if (!item || !isNonEmpty(p.category) || !isNonEmpty(p.note) || !isPosInt(p.amount) || !isSafeMode(p.mode) || !isValidDate(p.date) || p.date > today()) {
        return invalid("Check the expense details.");
      }
      patch = { category: p.category, note: p.note, amount: +p.amount, mode: p.mode, date: p.date };
    }
    if (entity === "Attendance") {
      item = Object.hasOwn(sessions, target) ? sessions[target] : null;
      const marks = p.marks;
      if (
        !item ||
        !marks ||
        typeof marks !== "object" ||
        !Object.keys(marks).length ||
        Object.entries(marks).some(([, v]) => !["P", "A", "U"].includes(String(v)))
      ) {
        return invalid("Only valid attendance marks (Present, Absent, Unmarked) can be saved.");
      }
      patch = { marks };
    }
    if (entity === "Homework") {
      item = hw.find((x: any) => x.seq === target);
      if (!item || !isNonEmpty(p.name) || !isNonEmpty(p.note) || !isValidDate(p.date)) {
        return invalid("Enter the homework title, assignment and due date.");
      }
      patch = { name: p.name, note: p.note, date: p.date };
    }
    if (entity === "Exam") {
      item = tests.find((x: any) => x.seq === target);
      const scores = p.scores;
      if (
        !item ||
        !isNonEmpty(p.name) ||
        !isValidDate(p.date) ||
        !isPosInt(p.max) ||
        +p.max > 10000 ||
        !scores ||
        typeof scores !== "object" ||
        !Object.keys(scores).length ||
        Object.keys(scores).some((id) => !Object.hasOwn(item.scores || {}, id)) ||
        Object.values({ ...item.scores, ...scores }).some(
          (v) => v !== "A" && v !== "" && v !== null && v !== undefined && (!Number.isFinite(+v) || +v < 0 || +v > +p.max),
        )
      ) {
        return invalid("Check the test name, maximum marks and student scores.");
      }
      const mergedScores = { ...item.scores, ...scores };
      patch = {
        name: p.name,
        date: p.date,
        max: +p.max,
        scores: mergedScores,
        ...(p.remarks && typeof p.remarks === "object" ? { remarks: { ...(item.remarks || {}), ...p.remarks } } : {}),
        ...(typeof p.examType === "string" ? { examType: p.examType.slice(0, 60) } : {}),
        summary: results(mergedScores, +p.max),
      };
    }
    if (!item || !patch) return invalid("This record is no longer available.");
    event = {
      kind: "Edit",
      entity,
      target,
      patch,
      name: item.name || item.note || item.date,
      recordAction: "Edited " + (entity === "Payment" ? "fee record" : entity === "Exam" ? "test" : entity.toLowerCase()),
    };
  }

  if (event.kind === "Void") {
    const targetItem = [...fees, ...expenses].find((f: any) => f.seq === event.target && !f.voided);
    if (!targetItem) return invalid("Transaction not found or already voided.");
    event = {
      kind: "Void",
      target: event.target,
      name: `${targetItem.kind === "Payment" ? "REC-" + String(targetItem.seq).padStart(6, "0") : targetItem.category} · ${targetItem.name || targetItem.note || ""}`,
      reason: typeof event.reason === "string" ? event.reason.trim().slice(0, 500) : "",
      recordAction: targetItem.kind === "Payment" ? "Voided receipt" : "Voided expense",
    };
  }

  const student = students.find((s: any) => s.id === event.student);
  if (event.kind === "Payment") {
    const count = Number(event.count || 1);
    const discount = Number(event.discount || 0);
    const computed = plan(student, fees, event.period, count, Number(event.amount), discount);
    if (
      !computed?.valid ||
      !isSafeMode(event.mode) ||
      !isValidDate(event.date) ||
      event.date > today()
    ) {
      return invalid("Check the payment amount, discount, selected fee cycles, method and date.");
    }
    // Duplicate payment guard: reject identical student+date+amount+period unless explicitly confirmed.
    const dup = fees.find(
      (f: any) =>
        !f.voided &&
        f.student === student.id &&
        f.date === event.date &&
        Number(f.amount) === computed.received &&
        f.period === event.period,
    );
    if (dup && !allowDuplicate) {
      return Response.json(
        {
          error: `A payment of ₹${computed.received} for ${student.name} on ${event.date} (REC-${String(dup.seq).padStart(6, "0")}) already exists. Confirm duplicate before recording.`,
          duplicateWarning: true,
        },
        { status: 409 },
      );
    }
    event = {
      kind: "Payment",
      student: student.id,
      name: student.name,
      group: groupName(student),
      period: event.period,
      count,
      amount: computed.received,
      ...(computed.discount > 0 ? { discount: computed.discount } : {}),
      ...(typeof event.note === "string" && event.note.trim() ? { note: event.note.trim().slice(0, 300) } : {}),
      mode: event.mode,
      date: event.date,
      brand: "Lakshya",
      allocations: computed.allocations,
      info: {
        ...computed.info,
        till:
          student.reference && !student.reviewed
            ? ""
            : paidThrough(student, [...fees, { student: student.id, allocations: computed.allocations }]),
      },
      recordAction: "Collected fee",
    };
  }

  let recipients: any[] = [];
  if (event.kind === "Attendance") {
    if (!isValidDate(event.date) || event.date > today()) return invalid("Check the attendance date.");
    const eligible = students.filter(
      (s: any) => (s.join || s.rosterFrom || "") <= event.date && (!s.end || s.end > event.date),
    );
    const eligibleMap = new Set(eligible.map((s: any) => s.id));
    const markEntries = Object.entries(event.marks || {});
    if (
      !markEntries.length ||
      markEntries.some(([id, v]) => !eligibleMap.has(id) || !["P", "A", "U"].includes(String(v)))
    ) {
      return invalid("Check attendance marks — students cannot be marked before joining date.");
    }
    // Clean unmarked values while preserving explicit batch-scoped saves.
    const cleanMarks: Record<string, string> = {};
    for (const [id, v] of markEntries) {
      cleanMarks[id] = String(v);
    }
    event.marks = cleanMarks;
    event.delivery = { ...(sessions[event.date]?.delivery || {}) };
    const sent = history.filter((e: any) => e?.kind === "Attendance" && e.date === event.date);
    for (const [id, v] of Object.entries(cleanMarks)) {
      if (v !== "A") continue;
      const s = eligible.find((st: any) => st.id === id);
      if (!s) continue;
      const prev = sent.find((e: any) => ["Accepted", "Unconfirmed"].includes(e.delivery?.[s.id]));
      if (prev) {
        event.delivery[s.id] = prev.delivery[s.id];
        continue;
      }
      const notify =
        event.send === true &&
        event.date === today() &&
        ready() &&
        s.optIn === true &&
        Boolean(parentNumber(s.phone)) &&
        sessions[event.date]?.marks?.[s.id] !== "A";
      if (notify) recipients.push(s);
      event.delivery[s.id] = notify ? "Unconfirmed" : "Not sent";
    }
    event.recordAction = event.batch && event.batch !== "All students" ? `Attendance (${event.batch})` : "Saved attendance";
  }

  if (["Exam", "Homework"].includes(event.kind)) {
    if (!grades.includes(event.grade) || !boards.includes(event.board) || !isNonEmpty(event.name, 160)) {
      return invalid();
    }
    const list = audience(students, event.grade, event.board, event.kind === "Exam" ? event.date : today());
    if (!list.length || JSON.stringify(event.ids) !== JSON.stringify(list.map((s: any) => s.id))) {
      return invalid("Student roster changed for this class & board. Reload and try again.");
    }
    event.batch = groupName(event);
    if (event.kind === "Exam") {
      if (
        !(Number(event.max) > 0) ||
        !event.scores ||
        Object.keys(event.scores).length !== list.length ||
        list.some((s: any) => {
          const v = event.scores[s.id];
          return v !== "A" && v !== "" && v !== null && v !== undefined && (!Number.isFinite(+v) || +v < 0 || +v > +event.max);
        })
      ) {
        return invalid("Check maximum marks and student scores.");
      }
      event.max = Number(event.max);
      event.summary = results(event.scores, event.max);
      event.examType = String(event.examType || "Unit test").slice(0, 60);
      event.remarks = event.remarks && typeof event.remarks === "object" ? event.remarks : {};
      event.recordAction = event.summary.pending ? "Created test (marks pending)" : "Recorded test results";
    } else {
      if (!isNonEmpty(event.note, 600)) return invalid("Enter homework details.");
      event.recordAction = "Assigned homework";
    }
    event.delivery = {};
    for (const s of list) event.delivery[s.id] = "Draft";
  }

  event.recordedBy = admin.id;
  if (mutationId) Object.assign(event, { mutationId, mutationHash, mutationSlot: admin.slot });
  const stamp = new Date().toISOString();

  try {
    const saved = await recordsFor(owner).append(history, { ...event, stamp });
    if (!saved) {
      const refreshed = await historyFor(owner);
      const index = mutationId
        ? refreshed.findIndex(
            (e: any) => e?.mutationId === mutationId && e.mutationHash === mutationHash && e.mutationSlot === admin.slot,
          )
        : -1;
      if (index >= 0) return responseFor(refreshed[index], index, refreshed, true);
      return Response.json(
        {
          error: "Another administrator saved at the same time. Your register has been refreshed — check before retrying.",
          latestHistory: admin.slot === 0 ? refreshed : operationalHistory(refreshed),
        },
        { status: 409 },
      );
    }
    after(() => recordsFor(owner).prune());
  } catch (err: any) {
    console.error("Lakshya storage write failed", err?.name || "Error");
    return Response.json(
      { error: "Storage is temporarily unavailable. Check your connection and retry." },
      { status: 503 },
    );
  }

  if (event.kind === "Attendance" && recipients.length) {
    const statuses: Record<string, string> = {};
    for (let i = 0; i < recipients.length; i += 5) {
      await Promise.all(
        recipients.slice(i, i + 5).map(async (s) => {
          statuses[s.id] = await send(s, event);
        }),
      );
    }
    try {
      await activeIO().create(statusPath(owner, seq), statuses);
      event.delivery = { ...event.delivery, ...statuses };
    } catch {
      /* saved reservation remains Unconfirmed — no automatic retry */
    }
  }

  const final = { ...event, stamp };
  if (!mutationId) {
    return Response.json(admin.slot === 0 ? final : { ok: true }, {
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  return responseFor(final, seq - 1, [...history, final]);
}

export async function GET(req: Request) {
  try {
    return await getRegister(req);
  } catch (err: any) {
    console.error("Lakshya register read failed", err?.name || "Error");
    return Response.json(
      { error: "Register temporarily unavailable. Reconnect and refresh." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}

export async function POST(req: Request) {
  try {
    return await saveRegister(req);
  } catch (err: any) {
    console.error("Lakshya save request failed", err?.name || "Error");
    return Response.json(
      { error: "Save could not be confirmed. Retry the same entry to safely verify." },
      { status: 503, headers: { "Cache-Control": "private, no-store" } },
    );
  }
}
