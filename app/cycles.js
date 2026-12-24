export const boards = [
  "CBSE",
  "Gujarat Board",
  "ICSE",
  "ISC",
  "IB",
  "Cambridge",
  "Other",
];
export const grades = Array.from({ length: 12 }, (_, i) => String(i + 1));

export const groupName = (s) =>
  s?.grade
    ? "Class " + s.grade + (s.board && s.board !== "Other" ? " · " + s.board : "")
    : "Set class & board";

export function addMonth(m, n = 1) {
  let [y, t] = m.split("-").map(Number);
  return new Date(Date.UTC(y, t - 1 + n, 1)).toISOString().slice(0, 7);
}

export function anchor(join, m) {
  let last = new Date(addMonth(m) + "-01T00:00:00Z").getTime() - 86400000;
  return (
    m +
    "-" +
    String(Math.min(+join.slice(-2), new Date(last).getUTCDate())).padStart(2, "0")
  );
}

export function cycle(s, m) {
  const start = anchor(s.join, m),
    dueDate = anchor(s.join, addMonth(m));
  const end = new Date(new Date(dueDate + "T00:00Z").getTime() - 86400000)
    .toISOString()
    .slice(0, 10);
  return { start, end, dueDate, period: m };
}

function periodPaymentTotals(s, valid) {
  const paid = Object.create(null);
  const discounted = Object.create(null);
  for (const f of valid) {
    if (f.student !== s.id || f.voided) continue;
    const allocs = Array.isArray(f.allocations)
      ? f.allocations
      : [{ period: f.period, amount: f.amount }];
    for (const a of allocs) {
      paid[a.period] = (paid[a.period] || 0) + Number(a.amount || 0);
      if (a.discount) discounted[a.period] = (discounted[a.period] || 0) + Number(a.discount || 0);
    }
    if (!allocs.some((a) => a.discount) && Number(f.discount) > 0 && f.period) {
      discounted[f.period] = (discounted[f.period] || 0) + Number(f.discount);
    }
  }
  return { paid, discounted };
}

/**
 * Generates joining-date-based billing cycles for a student strictly
 * before `month` (preserving ERP 1.0 contract) or up to `month` inclusive
 * when `includeCurrent` is true (for upcoming fee dues visibility).
 */
export function bills(s, month, valid, now, includeUpcoming = false) {
  const { paid, discounted } = periodPaymentTotals(s, valid);
  if (!s.join || (s.reference && !s.reviewed)) return [];
  let entries = [];
  let m = s.join.slice(0, 7);
  const limit = includeUpcoming ? addMonth(month, 1) : month;
  for (let guard = 0; m < limit && guard < 240; m = addMonth(m), guard++) {
    const c = cycle(s, m);
    if (s.end && s.end < c.dueDate) break;
    const isOpening = s.openingThrough && m <= s.openingThrough;
    const cashPaid = isOpening ? Number(s.fee) : paid[m] || 0;
    const disc = isOpening ? 0 : discounted[m] || 0;
    const settled = cashPaid + disc;
    const fee = Number(s.fee || 0);
    entries.push({
      ...c,
      s,
      fee,
      paid: cashPaid,
      discount: disc,
      balance: isOpening ? 0 : Math.max(0, fee - settled),
      status: isOpening
        ? "Paid"
        : Math.max(0, fee - settled) === 0
          ? "Paid"
          : settled > 0
            ? "Partially paid"
            : now && c.dueDate < now
              ? "Overdue"
              : now && c.dueDate === now
                ? "Due today"
                : "Upcoming",
    });
  }
  return entries;
}

export function upcomingBills(s, valid, now, daysAhead = 14) {
  const month = addMonth(now.slice(0, 7), 1);
  const endDate = new Date(Date.parse(now + "T00:00Z") + daysAhead * 86400000)
    .toISOString()
    .slice(0, 10);
  return bills(s, month, valid, now, false).filter(
    (b) => b.balance > 0 && b.dueDate > now && b.dueDate <= endDate,
  );
}

/**
 * Counts only explicitly marked Present ("P") and Absent ("A") days.
 * Unmarked ("U"), holidays (unless excludeHolidays === false), and dates
 * before joining or after leaving are never counted as absent.
 */
export function attendance(sessions, id, start, end, holidays = [], excludeHolidays = true) {
  const holidayDates = new Set(
    excludeHolidays ? holidays.map((h) => h.date) : [],
  );
  let list = Object.values(sessions).filter(
    (e) =>
      e.date >= start &&
      e.date <= end &&
      !holidayDates.has(e.date) &&
      (e.marks?.[id] === "P" || e.marks?.[id] === "A"),
  );
  return {
    count: list.length,
    present: list.filter((e) => e.marks[id] === "P").length,
    absent: list.filter((e) => e.marks[id] === "A").length,
  };
}

export function audience(students, g, b, d) {
  return students.filter(
    (s) =>
      !s.deleted &&
      s.grade === g &&
      s.board === b &&
      (!s.join || s.join <= d) &&
      (!s.end || s.end > d),
  );
}

/**
 * Computes exam statistics accurately without ever treating missing/blank
 * marks or absent students as zero.
 */
export function results(scores = {}, max = 0) {
  const entries = Object.values(scores || {});
  const nums = entries
    .filter((x) => x !== "" && x !== null && x !== undefined && x !== "A" && Number.isFinite(Number(x)))
    .map(Number);
  const count = nums.length;
  const maxNum = Number(max);
  const avg =
    count && maxNum > 0
      ? Math.round((nums.reduce((x, y) => x + y, 0) / count / maxNum) * 1000) / 10
      : null;
  const absent = entries.filter((x) => x === "A").length;
  const missing = entries.filter((x) => x === "" || x === null || x === undefined).length;
  return {
    count,
    avg,
    high: count ? Math.max(...nums) : null,
    low: count ? Math.min(...nums) : null,
    absent,
    missing,
    pending: missing > 0,
  };
}

export function notice(event, id) {
  const raw = event.scores?.[id];
  const graded = raw !== undefined && raw !== null && raw !== "" && raw !== "A" && Number.isFinite(Number(raw));
  return event.kind === "Homework"
    ? [event.name, event.note, event.date]
    : [
        event.name,
        event.date,
        raw === "A"
          ? "Absent"
          : !graded
            ? "Marks pending"
            : raw + "/" + event.max + " (" + Math.round((Number(raw) / Number(event.max)) * 100) + "%)",
        event.summary?.avg == null ? "No scores" : event.summary.avg + "%",
      ];
}
