import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { cycle, anchor, bills, attendance, results } from "../app/cycles.js";
import { plan, paidThrough, advanceCredit, paymentStatus, periodPaid } from "../app/payment-plan.js";
import { getLog } from "../app/monthly.js";
import { derive, operationalHistory, nextStudentId, studentVisibilityEvent } from "../app/data.js";
import { buildSyntheticHistory } from "../lib/seed-data.mjs";
import { storageMode, localIO, localTableRead, localTableWrite } from "../lib/local-store.mjs";
import { snapshotStore } from "../lib/snapshot-store.mjs";

test("joining-date fee cycles follow exact admission day and clamp short months", () => {
  const s = { id: "SB0001", join: "2026-05-15", fee: 1200 };
  const may = cycle(s, "2026-05");
  assert.equal(may.start, "2026-05-15");
  assert.equal(may.end, "2026-06-14");
  assert.equal(may.dueDate, "2026-06-15");

  // Jan 31 anchor clamps cleanly to Feb 28 in non-leap year 2026.
  assert.equal(anchor("2026-01-31", "2026-02"), "2026-02-28");
  assert.equal(anchor("2024-01-31", "2024-02"), "2024-02-29");
});

test("multi-month, partial, advance, and discount allocations calculate accurately", () => {
  const s = { id: "SB0002", join: "2026-05-10", fee: 1000 };

  // Partial payment
  const partial = plan(s, [], "2026-05", 1, 600);
  assert.equal(partial.valid, true);
  assert.equal(partial.remaining, 400);
  assert.equal(partial.advanceAmount, 0);

  const fee1 = { seq: 1, kind: "Payment", student: "SB0002", period: "2026-05", amount: 600, allocations: partial.allocations, info: partial.info };
  assert.equal(paymentStatus(fee1), "Partially paid");

  // Paying remainder + 2 months advance + ₹200 discount on 3-month window
  const combo = plan(s, [fee1], "2026-05", 3, 2200, 200);
  assert.equal(combo.expected, 2400); // 400 + 1000 + 1000
  assert.equal(combo.discount, 200);
  assert.equal(combo.netExpected, 2200);
  assert.equal(combo.valid, true);
  assert.equal(combo.remaining, 0);

  const fee2 = { seq: 2, kind: "Payment", student: "SB0002", period: "2026-05", amount: 2200, discount: 200, allocations: combo.allocations, info: combo.info };
  assert.equal(periodPaid(s, [fee1, fee2], "2026-05"), 1000);
  assert.equal(periodPaid(s, [fee1, fee2], "2026-06"), 1000);
  assert.equal(periodPaid(s, [fee1, fee2], "2026-07"), 1000);
  assert.equal(paidThrough(s, [fee1, fee2]), "2026-08-09");

  // Advance credit beyond current date
  const adv = plan(s, [fee1, fee2], "2026-08", 2, 2000);
  assert.equal(adv.valid, true);
  const fee3 = { seq: 3, kind: "Payment", student: "SB0002", period: "2026-08", amount: 2000, allocations: adv.allocations, info: { ...adv.info, advance: 1000 } };
  assert.equal(paymentStatus(fee3), "Advance");
  assert.ok(advanceCredit(s, [fee1, fee2, fee3], "2026-07-01") >= 2000);
});

test("attendance excludes unmarked days, holidays, and pre-joining dates", () => {
  const s = { id: "SB0003", join: "2026-06-10", end: "" };
  const sessions = {
    "2026-06-05": { date: "2026-06-05", marks: { SB0003: "A" } }, // before join
    "2026-06-10": { date: "2026-06-10", marks: { SB0003: "P" } },
    "2026-06-11": { date: "2026-06-11", marks: { SB0003: "A" } },
    "2026-06-12": { date: "2026-06-12", marks: { SB0003: "U" } }, // unmarked
    "2026-06-15": { date: "2026-06-15", marks: { SB0003: "A" } }, // holiday!
  };
  const holidays = [{ date: "2026-06-15", name: "Institute Off" }];

  const stats = attendance(sessions, "SB0003", "2026-06-10", "2026-06-30", holidays, true);
  assert.equal(stats.count, 2);
  assert.equal(stats.present, 1);
  assert.equal(stats.absent, 1);

  const log = getLog(sessions, s, "2026-06", holidays, true);
  assert.equal(log.present, 1);
  assert.equal(log.absent, 1);
  assert.equal(log.holidays, 1);
  assert.equal(log.calendarDays.find((d) => d.date === "2026-06-05").status, "NE");
  assert.equal(log.calendarDays.find((d) => d.date === "2026-06-12").status, "U");
  assert.equal(log.calendarDays.find((d) => d.date === "2026-06-15").status, "H");
});

test("exam results never treat missing marks or absences as zero", () => {
  const res = results({ SB0001: 18, SB0002: 14, SB0003: "A", SB0004: "" }, 20);
  assert.equal(res.count, 2);
  assert.equal(res.avg, 80); // (18+14)/2/20 * 100 = 80%, NOT 40%!
  assert.equal(res.high, 18);
  assert.equal(res.low, 14);
  assert.equal(res.absent, 1);
  assert.equal(res.missing, 1);
  assert.equal(res.pending, true);

  const allPending = results({ SB0001: "", SB0002: null }, 25);
  assert.equal(allPending.count, 0);
  assert.equal(allPending.avg, null);
  assert.equal(allPending.pending, true);
});

test("derive and operationalHistory preserve audit integrity and ERP 2.0 events", () => {
  const seed = buildSyntheticHistory();
  const d = derive(seed);
  assert.ok(d.students.length >= 18);
  assert.ok(d.batches.length >= 4);
  assert.ok(d.fees.some((f) => f.voided === true));
  assert.ok(d.fees.some((f) => f.reconciliation?.status === "Confirmed"));
  assert.ok(d.syllabus.length >= 5);
  assert.ok(d.enquiries.length >= 4);
  assert.ok(d.holidays.length >= 1);
  assert.ok(d.tests.some((t) => results(t.scores, t.max).pending));

  // Verify synthetic phone numbers are strictly placeholder 90000xxxxx
  for (const s of d.students) {
    assert.match(s.phone, /^90000\d{5}$/);
  }

  // Secondary admin operational history hides voided receipts & audit metadata
  const op = operationalHistory(seed);
  assert.equal(op.length, seed.length);
  const opDerived = derive(op);
  assert.equal(opDerived.students.length, d.students.length);
  assert.equal(opDerived.fees.filter((f) => f.voided).length, 0);
  assert.ok(op.every((r) => !("recordedBy" in r)));

  // Student soft delete preserves reserved ID
  const nextIdBefore = nextStudentId(d.students, d.deletedStudents);
  const withDel = [...seed, studentVisibilityEvent(d.students[0], true)];
  const d2 = derive(withDel);
  assert.equal(d2.deletedStudents.length, 1);
  assert.equal(nextStudentId(d2.students, d2.deletedStudents), nextIdBefore);
});

test("preview environment hard-blocks accidental production Blob writes", () => {
  const savedEnv = { ...process.env };
  try {
    process.env.BLOB_READ_WRITE_TOKEN = "fake-token-for-unit-test";
    process.env.VERCEL_ENV = "preview";
    delete process.env.LAKSHYA_ALLOW_PREVIEW_BLOB;
    delete process.env.LAKSHYA_STORAGE_MODE;
    assert.equal(storageMode(), "local");

    process.env.VERCEL_ENV = "production";
    assert.equal(storageMode(), "blob");
  } finally {
    process.env = savedEnv;
  }
});

test("isolated local storage enforces exclusive snapshot creation and ETag checks", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "lakshya-erp-test-"));
  const oldDir = process.env.LAKSHYA_DATA_DIR;
  process.env.LAKSHYA_DATA_DIR = tmpDir;
  try {
    const store = snapshotStore(localIO, "lakshya-register-v1/test/");
    const ev1 = { kind: "Batch", name: "Test Batch", stamp: new Date().toISOString() };
    const ok1 = await store.append([], ev1);
    assert.equal(ok1, true);
    const latest = await store.latest();
    assert.equal(latest.length, 1);

    // Competing writer at same sequence must fail cleanly
    const ev2 = { kind: "Batch", name: "Conflict Batch", stamp: new Date().toISOString() };
    const ok2 = await store.append([], ev2);
    assert.equal(ok2, false);

    // Table ETag check
    localTableWrite("lakshya-db-v1/access.json", [[1, "owner", "[]", 0, 0]], null);
    const read = localTableRead("lakshya-db-v1/access.json");
    assert.equal(read.rows.length, 1);
    assert.throws(() => localTableWrite("lakshya-db-v1/access.json", [], "bad-etag"));
  } finally {
    if (oldDir === undefined) delete process.env.LAKSHYA_DATA_DIR;
    else process.env.LAKSHYA_DATA_DIR = oldDir;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("voided expense stays preserved in allExpenses audit trail but excluded from active expenses", () => {
  const history = [
    { kind: "Expense", category: "Electricity", note: "Wrong bill", amount: 1500, mode: "UPI", date: "2026-06-05", stamp: "2026-06-05T10:00:00Z" },
    { kind: "Void", target: 1, reason: "Entered twice", stamp: "2026-06-05T11:00:00Z" },
  ];
  const d = derive(history);
  assert.equal(d.expenses.length, 0);
  assert.equal(d.allExpenses.length, 1);
  assert.equal(d.allExpenses[0].voided, true);
});
