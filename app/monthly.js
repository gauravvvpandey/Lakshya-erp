export function getLog(sessions, s, m) {
  const days = Object.values(sessions)
    .filter((e) => e.date.startsWith(m) && e.marks[s.id])
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, status: e.marks[s.id] }));
  const present = days.filter((e) => e.status === "P").length;
  const month = new Date(m + "-01T12:00Z").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
  return { period: m, days, present, month, count: days.length };
}
