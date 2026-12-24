export function getLog(sessions, s, m, holidays = [], excludeHolidays = true) {
  const [year, monthNum] = m.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNum, 0)).getUTCDate();
  const holidayMap = new Map(
    holidays.filter((h) => h.date?.startsWith(m)).map((h) => [h.date, h]),
  );
  const days = [];
  let present = 0;
  let absent = 0;
  let unmarked = 0;
  let holidayCount = 0;

  for (let d = 1; d <= lastDay; d++) {
    const date = `${m}-${String(d).padStart(2, "0")}`;
    const enrolled =
      (!s.join || date >= s.join) && (!s.end || date < s.end);
    const holiday = holidayMap.get(date);
    const mark = sessions[date]?.marks?.[s.id];

    if (!enrolled) {
      days.push({ date, status: "NE" });
      continue;
    }
    if (holiday && excludeHolidays) {
      holidayCount++;
      days.push({ date, status: "H", holiday: holiday.name });
      continue;
    }
    if (mark === "P") {
      present++;
      days.push({ date, status: "P" });
    } else if (mark === "A") {
      absent++;
      days.push({ date, status: "A" });
    } else {
      unmarked++;
      days.push({ date, status: "U" });
    }
  }

  const markedDays = days.filter((e) => e.status === "P" || e.status === "A");
  const month = new Date(m + "-01T12:00Z").toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  return {
    period: m,
    days: markedDays,
    calendarDays: days,
    present,
    absent,
    unmarked,
    holidays: holidayCount,
    month,
    count: markedDays.length,
  };
}
