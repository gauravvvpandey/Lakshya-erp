import { addMonth, cycle, results } from "../app/cycles.js";
import { plan, paidThrough } from "../app/payment-plan.js";
import { today } from "../app/data.js";

/**
 * Generates a realistic, strictly SYNTHETIC dataset for isolated sandbox/testing.
 * Uses fictional names and placeholder 90000xxxxx numbers — NEVER real student data.
 * Invoked ONLY when LAKSHYA_SEED_DEMO=true AND storageMode() === 'local'.
 */
export function buildSyntheticHistory() {
  const now = today();
  const thisMonth = now.slice(0, 7);
  const stampBase = new Date(Date.now() - 60 * 86400000);
  let offsetMin = 0;
  const stamp = () => {
    offsetMin += 15;
    return new Date(stampBase.getTime() + offsetMin * 60000).toISOString();
  };

  const events = [];
  const push = (e) => events.push({ ...e, recordedBy: "demo-owner", stamp: stamp() });

  // 1. Settings
  push({
    kind: "Settings",
    values: {
      instituteName: "Lakshya Educational Hub",
      shortName: "Lakshya",
      tagline: "A Legacy to Excellence",
      location: "Kim, Surat, Gujarat",
      academicYear: "2026-27",
      academicYears: ["2025-26", "2026-27", "2027-28"],
      excludeHolidays: true,
      receiptTerms: "Fees are non-refundable and non-transferable.",
    },
    recordAction: "Configured institute settings",
  });

  // 2. Batches
  const batchList = [
    { name: "Morning Scholars", subject: "Maths & Science", time: "07:00" },
    { name: "Class 10 Board Batch", subject: "Maths, Science & English", time: "16:00" },
    { name: "Class 9 Foundation", subject: "Maths & Science", time: "17:30" },
    { name: "Junior Champions (6–8)", subject: "All Subjects", time: "18:45" },
  ];
  for (const b of batchList) {
    push({ kind: "Batch", ...b, recordAction: "Added batch" });
  }

  // 3. Synthetic Students (20 realistic Gujarat/Kim profiles, placeholder phones)
  const rawStudents = [
    ["SB0001", "Aarav Patel", "Rajesh Patel", "9000010001", "10", "CBSE", "Class 10 Board Batch", "15", 1200, 3, "Gajera Vidyabhavan, Kim"],
    ["SB0002", "Diya Shah", "Kiran Shah", "9000010002", "10", "CBSE", "Class 10 Board Batch", "05", 1200, 4, "Delhi Public School, Surat"],
    ["SB0003", "Vivaan Desai", "Nitin Desai", "9000010003", "10", "Gujarat Board", "Class 10 Board Batch", "12", 1200, 3, "Sardar Patel Vidyalaya, Kim"],
    ["SB0004", "Ananya Mehta", "Sanjay Mehta", "9000010004", "10", "Gujarat Board", "Morning Scholars", "20", 1200, 3, "Vidya Mandir, Kim"],
    ["SB0005", "Krish Joshi", "Dipak Joshi", "9000010005", "10", "CBSE", "Morning Scholars", "08", 1200, 2, "P.P. Savani, Kim"],
    ["SB0006", "Meera Solanki", "Haresh Solanki", "9000010006", "9", "CBSE", "Class 9 Foundation", "10", 900, 4, "Gajera Vidyabhavan, Kim"],
    ["SB0007", "Devanshi Parmar", "Mahesh Parmar", "9000010007", "9", "CBSE", "Class 9 Foundation", "18", 900, 3, "LP Savani Academy"],
    ["SB0008", "Rohan Chaudhary", "Vikram Chaudhary", "9000010008", "9", "Gujarat Board", "Class 9 Foundation", "03", 900, 3, "Navrachana High, Kim"],
    ["SB0009", "Ishita Prajapati", "Bharat Prajapati", "9000010009", "9", "Gujarat Board", "Class 9 Foundation", "15", 900, 2, "Sardar Patel Vidyalaya, Kim"],
    ["SB0010", "Kabir Nair", "Suresh Nair", "9000010010", "8", "CBSE", "Junior Champions (6–8)", "07", 800, 4, "Gajera Vidyabhavan, Kim"],
    ["SB0011", "Saanvi Rathod", "Jayesh Rathod", "9000010011", "8", "ICSE", "Junior Champions (6–8)", "14", 800, 3, "St. Xavier's, Surat"],
    ["SB0012", "Arjun Gohil", "Prakash Gohil", "9000010012", "8", "Gujarat Board", "Junior Champions (6–8)", "22", 800, 2, "Vidya Mandir, Kim"],
    ["SB0013", "Pari Trivedi", "Anil Trivedi", "9000010013", "7", "CBSE", "Junior Champions (6–8)", "06", 700, 3, "P.P. Savani, Kim"],
    ["SB0014", "Yash Bhatt", "Hitesh Bhatt", "9000010014", "7", "Gujarat Board", "Junior Champions (6–8)", "11", 700, 2, "Navrachana High, Kim"],
    ["SB0015", "Kavya Vaghela", "Ramesh Vaghela", "9000010015", "6", "CBSE", "Junior Champions (6–8)", "16", 500, 2, "LP Savani Academy"],
    ["SB0016", "Reyansh Panchal", "Mukesh Panchal", "9000010016", "10", "CBSE", "Class 10 Board Batch", "04", 1200, 1, "Delhi Public School, Surat"],
    ["SB0017", "Nisha Makwana", "Dinesh Makwana", "9000010017", "9", "CBSE", "Class 9 Foundation", "19", 900, 1, "Gajera Vidyabhavan, Kim"],
    ["SB0018", "Tirth Modi", "Paresh Modi", "9000010018", "12", "CBSE", "Morning Scholars", "09", 1800, 3, "Gajera Vidyabhavan, Kim"],
    ["SB0019", "Shreya Tiwari", "Manoj Tiwari", "9000010019", "11", "CBSE", "Morning Scholars", "13", 1500, 2, "P.P. Savani, Kim"],
    ["SB0020", "Parth Thakor", "Ashok Thakor", "9000010020", "8", "CBSE", "Junior Champions (6–8)", "02", 800, 4, "Sardar Patel Vidyalaya, Kim"],
  ];

  const students = [];
  for (const [id, name, parent, phone, grade, board, batch, dayStr, fee, monthsAgo, school] of rawStudents) {
    const joinMonth = addMonth(thisMonth, -monthsAgo);
    const join = `${joinMonth}-${dayStr}`;
    const st = {
      kind: "Student",
      id,
      name,
      parent,
      phone,
      grade,
      board,
      batch,
      fee,
      join,
      school,
      email: "",
      address: "Kim, Surat",
      academicYear: "2026-27",
      status: id === "SB0020" ? "Inactive" : "Active",
      end: id === "SB0020" ? `${addMonth(thisMonth, -1)}-28` : "",
      optIn: true,
      deleted: false,
      recordAction: "Added student",
    };
    students.push(st);
    push(st);
  }

  // 4. Holidays
  const holidayDates = [
    { date: `${addMonth(thisMonth, -1)}-15`, name: "Institute Holiday", note: "Scheduled break" },
    { date: `${thisMonth}-25`, name: "Winter Break Day", note: "Festival holiday" },
  ];
  for (const h of holidayDates) {
    push({ kind: "Holiday", ...h, recordAction: "Added holiday" });
  }

  // 5. Attendance for the past ~28 days (excluding Sundays & holidays & today so Pulse shows pending!)
  const activeStudents = students.filter((s) => !s.end);
  const holidaySet = new Set(holidayDates.map((h) => h.date));
  const nowMs = Date.parse(now + "T00:00:00Z");

  for (let d = 28; d >= 1; d--) {
    const dt = new Date(nowMs - d * 86400000);
    const iso = dt.toISOString().slice(0, 10);
    if (dt.getUTCDay() === 0 || holidaySet.has(iso)) continue;
    const eligible = activeStudents.filter((s) => s.join <= iso);
    if (!eligible.length) continue;
    const marks = {};
    const delivery = {};
    eligible.forEach((s, idx) => {
      // Deterministic realistic absence pattern (~90% attendance overall).
      const absent = (d * 7 + idx * 13) % 17 === 0 || (s.id === "SB0003" && d % 5 === 0);
      marks[s.id] = absent ? "A" : "P";
      if (absent) delivery[s.id] = "Not sent";
    });
    push({
      kind: "Attendance",
      batch: "All students",
      date: iso,
      marks,
      delivery,
      recordAction: "Attendance",
    });
  }

  // Mark Morning Scholars attendance for today so Pulse shows partial completion!
  const morningToday = activeStudents.filter((s) => s.batch === "Morning Scholars" && s.join <= now);
  if (morningToday.length) {
    const marks = {};
    morningToday.forEach((s, i) => (marks[s.id] = i === 1 ? "A" : "P"));
    push({
      kind: "Attendance",
      batch: "Morning Scholars",
      date: now,
      marks,
      delivery: { [morningToday[1]?.id || morningToday[0].id]: "Not sent" },
      recordAction: "Attendance",
    });
  }

  // 6. Payments (paid, partial, advance, discount, overdue, reconciled & unreconciled, 1 voided)
  const validFees = [];
  const addPay = (s, startPeriod, count, mode, payDate, opts = {}) => {
    const computed = plan(s, validFees, startPeriod, count, opts.amount ?? null, opts.discount ?? 0);
    if (!computed?.valid) return null;
    const seq = events.length + 1;
    const ev = {
      kind: "Payment",
      student: s.id,
      name: s.name,
      group: `Class ${s.grade} · ${s.board}`,
      period: startPeriod,
      count,
      amount: computed.received,
      ...(computed.discount ? { discount: computed.discount } : {}),
      ...(opts.note ? { note: opts.note } : {}),
      mode,
      date: payDate,
      brand: "Lakshya",
      allocations: computed.allocations,
      info: {
        ...computed.info,
        till: paidThrough(s, [...validFees, { student: s.id, allocations: computed.allocations }]),
      },
      recordAction: "Payment",
    };
    push(ev);
    if (!opts.voided) validFees.push({ ...ev, seq });
    if (opts.reconciled) {
      push({
        kind: "Reconcile",
        target: seq,
        status: "Confirmed",
        ref: opts.ref || `${mode}-${String(seq).padStart(4, "0")}`,
        note: "Verified manually in sandbox",
        recordAction: "Reconciled payment",
      });
    }
    if (opts.voided) {
      push({
        kind: "Void",
        target: seq,
        reason: "Duplicate entry reversal (demo)",
        recordAction: "Voided transaction",
      });
    }
    return seq;
  };

  // Seed realistic fee coverage:
  // Paid current & past
  addPay(students[0], students[0].join.slice(0, 7), 3, "UPI", `${addMonth(thisMonth, -1)}-16`, { reconciled: true, ref: "UPI-882101" });
  addPay(students[1], students[1].join.slice(0, 7), 4, "Bank", `${thisMonth}-06`, { reconciled: true, ref: "NEFT-44219" });
  addPay(students[1], addMonth(thisMonth, 0), 2, "UPI", `${thisMonth}-08`, { note: "2 months advance paid", reconciled: false });
  // Partial payment
  addPay(students[2], students[2].join.slice(0, 7), 2, "Cash", `${addMonth(thisMonth, -1)}-15`, { reconciled: true });
  addPay(students[2], addMonth(thisMonth, -1), 1, "Cash", `${thisMonth}-02`, { amount: 600, note: "Remaining ₹600 promised next week" });
  // Discounted payment
  addPay(students[3], students[3].join.slice(0, 7), 2, "UPI", `${addMonth(thisMonth, -1)}-22`, { discount: 200, note: "Sibling concession", reconciled: true });
  // Paid up today (today's collection!)
  addPay(students[4], students[4].join.slice(0, 7), 2, "UPI", now, { reconciled: false });
  addPay(students[5], students[5].join.slice(0, 7), 4, "Cash", `${thisMonth}-10`, { reconciled: true });
  addPay(students[6], students[6].join.slice(0, 7), 2, "UPI", `${addMonth(thisMonth, -1)}-18`, { reconciled: true });
  // Voided demo receipt
  addPay(students[7], students[7].join.slice(0, 7), 1, "Cash", `${addMonth(thisMonth, -2)}-05`, { voided: true });
  addPay(students[7], students[7].join.slice(0, 7), 3, "UPI", `${thisMonth}-04`, { reconciled: true });
  addPay(students[9], students[9].join.slice(0, 7), 4, "Bank", `${thisMonth}-09`, { reconciled: true });
  addPay(students[10], students[10].join.slice(0, 7), 2, "UPI", `${addMonth(thisMonth, -1)}-15`, { reconciled: true });
  addPay(students[12], students[12].join.slice(0, 7), 3, "Cash", now, { reconciled: false });
  addPay(students[14], students[14].join.slice(0, 7), 2, "Cash", `${thisMonth}-16`, { reconciled: true });
  addPay(students[17], students[17].join.slice(0, 7), 3, "Bank", `${thisMonth}-10`, { reconciled: true });
  addPay(students[18], students[18].join.slice(0, 7), 2, "UPI", `${thisMonth}-14`, { reconciled: false });
  // Note: SB0009 (Ishita), SB0012 (Arjun), SB0014 (Yash), SB0016 (Reyansh), SB0017 (Nisha) intentionally left overdue/due for realistic Pulse alerts!

  // 7. Expenses across realistic categories
  const expenseItems = [
    ["Classroom rent", "Monthly tuition hall rent — Kim", 12000, "Bank", `${thisMonth}-02`],
    ["Electricity", "DGVCL electricity bill", 2450, "UPI", `${thisMonth}-05`],
    ["Teaching materials", "Printed worksheets & board markers", 1350, "Cash", `${thisMonth}-08`],
    ["Staff expenses", "Assistant coordinator honorarium", 4000, "Bank", `${thisMonth}-10`],
    ["Software", "Cloud hosting & domain renewal", 850, "UPI", `${thisMonth}-12`],
    ["Marketing", "Pamphlets for local society", 1200, "Cash", `${addMonth(thisMonth, -1)}-14`],
    ["Classroom rent", "Monthly tuition hall rent — Kim", 12000, "Bank", `${addMonth(thisMonth, -1)}-02`],
    ["Electricity", "DGVCL electricity bill", 2180, "UPI", `${addMonth(thisMonth, -1)}-06`],
    ["Equipment", "Whiteboard stand & chart set", 3200, "Cash", `${addMonth(thisMonth, -2)}-19`],
    ["Maintenance", "AC filter servicing", 950, "UPI", `${addMonth(thisMonth, -2)}-24`],
  ];
  for (const [category, note, amount, mode, date] of expenseItems) {
    push({ kind: "Expense", category, note, amount, mode, date, recordAction: "Expense" });
  }

  // 8. Academic Tests (3 graded + 1 pending marks!) & Homework
  const c10cbse = activeStudents.filter((s) => s.grade === "10" && s.board === "CBSE");
  if (c10cbse.length) {
    const scores1 = Object.fromEntries(c10cbse.map((s, i) => [s.id, i === 2 ? "A" : 18 - (i * 2) % 6]));
    push({
      kind: "Exam",
      grade: "10",
      board: "CBSE",
      batch: "Class 10 · CBSE",
      date: `${addMonth(thisMonth, -1)}-20`,
      name: "Mathematics · Quadratic Equations",
      examType: "Unit test",
      ids: c10cbse.map((s) => s.id),
      scores: scores1,
      max: 20,
      summary: results(scores1, 20),
      remarks: { [c10cbse[0].id]: "Strong problem solving steps." },
      delivery: Object.fromEntries(c10cbse.map((s) => [s.id, "Draft"])),
      recordAction: "Exam",
    });

    const scores2 = Object.fromEntries(c10cbse.map((s, i) => [s.id, 36 + ((i * 5) % 13)]));
    push({
      kind: "Exam",
      grade: "10",
      board: "CBSE",
      batch: "Class 10 · CBSE",
      date: `${thisMonth}-06`,
      name: "Science · Light & Reflection",
      examType: "Chapter test",
      ids: c10cbse.map((s) => s.id),
      scores: scores2,
      max: 50,
      summary: results(scores2, 50),
      remarks: { [c10cbse[0].id]: "Excellent ray diagrams!", [c10cbse[1].id]: "Revise mirror formula sign convention." },
      delivery: Object.fromEntries(c10cbse.map((s) => [s.id, "Draft"])),
      recordAction: "Exam",
    });

    // Pending marks exam (demonstrates missing marks handling & Pulse alert!)
    const scoresPending = Object.fromEntries(c10cbse.map((s) => [s.id, ""]));
    push({
      kind: "Exam",
      grade: "10",
      board: "CBSE",
      batch: "Class 10 · CBSE",
      date: now,
      name: "Mathematics · Trigonometry",
      examType: "Weekly test",
      ids: c10cbse.map((s) => s.id),
      scores: scoresPending,
      max: 25,
      summary: results(scoresPending, 25),
      remarks: {},
      delivery: Object.fromEntries(c10cbse.map((s) => [s.id, "Draft"])),
      recordAction: "Exam",
    });
  }

  const c9cbse = activeStudents.filter((s) => s.grade === "9" && s.board === "CBSE");
  if (c9cbse.length) {
    const scores9 = Object.fromEntries(c9cbse.map((s, i) => [s.id, 21 - ((i * 3) % 7)]));
    push({
      kind: "Exam",
      grade: "9",
      board: "CBSE",
      batch: "Class 9 · CBSE",
      date: `${thisMonth}-10`,
      name: "Mathematics · Triangles",
      examType: "Unit test",
      ids: c9cbse.map((s) => s.id),
      scores: scores9,
      max: 25,
      summary: results(scores9, 25),
      remarks: {},
      delivery: Object.fromEntries(c9cbse.map((s) => [s.id, "Draft"])),
      recordAction: "Exam",
    });

    push({
      kind: "Homework",
      grade: "9",
      board: "CBSE",
      batch: "Class 9 · CBSE",
      date: new Date(nowMs + 2 * 86400000).toISOString().slice(0, 10),
      name: "Mathematics",
      note: "NCERT Ex 7.2 — solve questions 1 to 6 in notebook.",
      ids: c9cbse.map((s) => s.id),
      delivery: Object.fromEntries(c9cbse.map((s) => [s.id, "Draft"])),
      recordAction: "Homework",
    });
  }

  // 9. Syllabus tracker items
  const syllabusRows = [
    ["SY0001", "CBSE", "10", "Mathematics", "Class 10 Board Batch", "Ch 4: Quadratic Equations", "Factorisation & Discriminant", "Test completed", `${addMonth(thisMonth, -1)}-18`, `${addMonth(thisMonth, -1)}-19`],
    ["SY0002", "CBSE", "10", "Mathematics", "Class 10 Board Batch", "Ch 8: Introduction to Trigonometry", "Identities & heights", "Revision pending", `${thisMonth}-18`, `${thisMonth}-17`],
    ["SY0003", "CBSE", "10", "Science", "Class 10 Board Batch", "Ch 9: Light — Reflection & Refraction", "Ray diagrams & lens formula", "Revised", `${thisMonth}-05`, `${thisMonth}-05`],
    ["SY0004", "CBSE", "10", "Science", "Class 10 Board Batch", "Ch 11: Electricity", "Ohm's Law & Circuits", "In progress", `${addMonth(thisMonth, 1)}-05`, ""],
    ["SY0005", "CBSE", "9", "Mathematics", "Class 9 Foundation", "Ch 7: Triangles", "Congruence rules", "Completed", `${thisMonth}-10`, `${thisMonth}-12`],
    ["SY0006", "Gujarat Board", "10", "Mathematics", "Class 10 Board Batch", "Ch 5: Arithmetic Progressions", "nth term & sum", "Not started", `${addMonth(thisMonth, 1)}-12`, ""],
  ];
  for (const [id, board, grade, subject, batch, chapter, topic, status, plannedDate, actualDate] of syllabusRows) {
    push({ kind: "Syllabus", id, board, grade, subject, batch, chapter, topic, status, plannedDate, actualDate, notes: "", recordAction: "Updated syllabus" });
  }

  // 10. Admission Enquiries
  const enquiryRows = [
    ["ENQ0001", "Atharva Kulkarni", "Snehal Kulkarni", "9000020001", "10", "CBSE", "Gajera Vidyabhavan, Kim", `${thisMonth}-15`, "Parent referral", 1200, now, "Follow-up pending", "Asked for afternoon board batch timings."],
    ["ENQ0002", "Riya Chawla", "Rakesh Chawla", "9000020002", "9", "CBSE", "P.P. Savani, Kim", `${thisMonth}-18`, "Walk-in", 900, new Date(nowMs + 86400000).toISOString().slice(0, 10), "Demo scheduled", "Demo for Maths this weekend."],
    ["ENQ0003", "Siddharth Verma", "Ajay Verma", "9000020003", "8", "ICSE", "St. Xavier's, Surat", `${thisMonth}-20`, "WhatsApp", 800, now, "New enquiry", "Inquired about tuition fees."],
    ["ENQ0004", "Hetal Gajjar", "Ramesh Gajjar", "9000020004", "10", "Gujarat Board", "Sardar Patel Vidyalaya", `${addMonth(thisMonth, -1)}-28`, "Pamphlet", 1200, "", "Demo completed", "Parents liked teaching pace."],
    ["ENQ0005", "Naitik Dave", "Pankaj Dave", "9000020005", "7", "CBSE", "LP Savani Academy", `${addMonth(thisMonth, -1)}-12`, "Parent referral", 700, "", "Admission confirmed", "Ready to convert to student profile."],
  ];
  for (const [id, name, parent, phone, grade, board, school, enquiryDate, source, proposedFee, followUpDate, stage, notes] of enquiryRows) {
    push({ kind: "Enquiry", id, name, parent, phone, grade, board, school, enquiryDate, source, proposedFee, followUpDate, stage, notes, recordAction: "Saved enquiry" });
  }

  // 11. Student Notes & Communication log
  push({
    kind: "StudentNote",
    id: "NT0001",
    studentId: "SB0001",
    category: "Remark",
    note: "Consistent homework completion and leads board sample-paper discussion.",
    date: now,
    recordAction: "Added student note",
  });
  push({
    kind: "CommLog",
    id: "CM0001",
    studentId: "SB0003",
    recipientName: "Nitin Desai",
    phone: "9000010003",
    category: "Fee reminder",
    channel: "WhatsApp (manual)",
    templateKey: "lakshya_fee_reminder",
    message: "Namaste, reminder for remaining tuition balance ₹600 for Vivaan Desai.",
    status: "Ready to share",
    refDate: now,
    recordAction: "Logged communication",
  });

  return events;
}
