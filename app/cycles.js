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
  s.grade
    ? "Class " + s.grade + (s.board && s.board!=="Other" ? " · " + s.board : "")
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
    String(Math.min(+join.slice(-2), new Date(last).getUTCDate())).padStart(
      2,
      "0",
    )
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
export function bills(s, month, valid, now) {
  const paid = {};
  for (const f of valid)
    if (f.student === s.id && !f.voided)
      for (const a of (f.allocations || [{period:f.period,amount:f.amount}])) paid[a.period] = (paid[a.period] || 0) + Number(a.amount);
  if (!s.join || (s.reference && !s.reviewed)) return [];
  let entries = [],
    m = s.join.slice(0, 7);
  for (; m < month; m = addMonth(m)) {
    const c = cycle(s, m);
    if (s.end && s.end < c.dueDate) break;
    entries.push({
      ...c,
      s,
      paid: s.openingThrough && m<=s.openingThrough ? Number(s.fee) : paid[m] || 0,
      balance: s.openingThrough && m<=s.openingThrough ? 0 : Math.max(0, s.fee - (paid[m] || 0)),
    });
  }
  return entries;
}
export function attendance(sessions, id, start, end) {
  let list = Object.values(sessions).filter(
    (e) => e.date >= start && e.date <= end && e.marks[id],
  );
  return {
    count: list.length,
    present: list.filter((e) => e.marks[id] === "P").length,
  };
}
export function audience(students, g, b, d) {
  return students.filter(
    (s) =>
      s.grade === g && s.board === b && s.join <= d && (!s.end || s.end > d),
  );
}
export function results(scores, max) {
  let nums = Object.values(scores)
    .filter((x) => x !== "" && x !== "A")
    .map(Number);
  let count = nums.length,
    avg = count
      ? Math.round((nums.reduce((x, y) => x + y, 0) / count / max) * 1000) / 10
      : null;
  return {
    count,
    avg,
    high: count ? Math.max(...nums) : null,
    absent: Object.values(scores).filter((x) => x === "A").length,
  };
}
export function notice(event, id) {
  return event.kind === "Homework"
    ? [event.name, event.note, event.date]
    : [
        event.name,
        event.date,
        event.scores[id] === "A"
          ? "Absent"
          : event.scores[id] +
            "/" +
            event.max +
            " (" +
            Math.round((event.scores[id] / event.max) * 100) +
            "%)",
        event.summary.avg === null ? "No scores" : event.summary.avg + "%",
      ];
}
