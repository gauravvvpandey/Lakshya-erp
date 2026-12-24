import { addMonth, cycle } from "./cycles.js";

export const allocations = (f) =>
  Array.isArray(f.allocations)
    ? f.allocations
    : [{ period: f.period, amount: Number(f.amount || 0) }];

export function periodDiscount(s, fees, m) {
  return fees
    .filter((f) => !f.voided && f.student === s.id)
    .reduce((sum, f) => {
      const allocs = allocations(f);
      const fromAllocs = allocs
        .filter((a) => a.period === m && Number(a.discount) > 0)
        .reduce((n, a) => n + Number(a.discount), 0);
      if (fromAllocs > 0) return sum + fromAllocs;
      if (!allocs.some((a) => Number(a.discount) > 0) && Number(f.discount) > 0 && f.period === m) {
        return sum + Number(f.discount);
      }
      return sum;
    }, 0);
}

export function periodPaid(s, fees, m) {
  if (s.openingThrough && s.join && m <= s.openingThrough && m >= s.join.slice(0, 7)) {
    return Number(s.fee);
  }
  const cash = fees
    .filter((f) => !f.voided && f.student === s.id)
    .flatMap(allocations)
    .filter((a) => a.period === m)
    .reduce((n, a) => n + Number(a.amount || 0), 0);
  const disc = periodDiscount(s, fees, m);
  return cash + disc;
}

export function periodCashPaid(s, fees, m) {
  if (s.openingThrough && s.join && m <= s.openingThrough && m >= s.join.slice(0, 7)) {
    return Number(s.fee);
  }
  return fees
    .filter((f) => !f.voided && f.student === s.id)
    .flatMap(allocations)
    .filter((a) => a.period === m)
    .reduce((n, a) => n + Number(a.amount || 0), 0);
}

/**
 * Computes joining-date-based payment allocation across 1–12 fee cycles,
 * with backward-compatible optional discount support and advance spill-over.
 */
export function plan(s, fees, start, count, amount, discountInput = 0) {
  if (
    !s?.join ||
    !/^\d{4}-(0[1-9]|1[012])$/.test(start) ||
    start < s.join.slice(0, 7) ||
    !Number.isSafeInteger(count) ||
    count < 1 ||
    count > 12 ||
    !(Number(s.fee) > 0)
  ) {
    return null;
  }

  const rows = [];
  let expected = 0;
  for (let i = 0; i < count; i++) {
    const period = addMonth(start, i);
    if (s.end && cycle(s, period).start >= s.end) return null;
    const balance = Math.max(0, Number(s.fee) - periodPaid(s, fees, period));
    rows.push({ period, balance });
    expected += balance;
  }

  const discount = Math.max(0, Math.round(Number(discountInput || 0)));
  if (!Number.isSafeInteger(discount) || discount > expected) {
    return {
      rows,
      expected,
      discount,
      netExpected: Math.max(0, expected - discount),
      received: Number(amount || 0),
      allocations: [],
      remaining: expected,
      valid: false,
      advanceAmount: 0,
    };
  }

  const netExpected = Math.max(0, expected - discount);
  const received = amount == null ? netExpected : Number(amount);

  if (!Number.isSafeInteger(received) || received <= 0 || received > 10000000) {
    return {
      rows,
      expected,
      discount,
      netExpected,
      received,
      allocations: [],
      remaining: netExpected,
      valid: false,
      advanceAmount: 0,
    };
  }

  let leftCash = received;
  let leftDisc = discount;
  const applied = [];

  for (let i = 0; (leftCash > 0 || leftDisc > 0) && i < 120; i++) {
    const period = addMonth(start, i);
    if (s.end && cycle(s, period).start >= s.end) break;
    let balance = Math.max(0, Number(s.fee) - periodPaid(s, fees, period));
    if (balance <= 0) continue;

    // Apply discount strictly inside the explicitly selected cycle window first.
    let discApplied = 0;
    if (leftDisc > 0 && i < count) {
      discApplied = Math.min(leftDisc, balance);
      balance -= discApplied;
      leftDisc -= discApplied;
    }

    const cashApplied = Math.min(leftCash, balance);
    leftCash -= cashApplied;

    if (cashApplied > 0 || discApplied > 0) {
      applied.push({
        period,
        amount: cashApplied,
        ...(discApplied > 0 ? { discount: discApplied } : {}),
      });
    }
  }

  const last = applied.at(-1)?.period || start;
  const rangeEnd = addMonth(start, count - 1);
  const end = last > rangeEnd ? last : rangeEnd;

  const rest = rows.reduce((n, r) => {
    const hit = applied.find((a) => a.period === r.period);
    const covered = (hit?.amount || 0) + (hit?.discount || 0);
    return n + Math.max(0, r.balance - covered);
  }, 0);

  const advanceAmount = applied
    .filter((a) => a.period > rangeEnd)
    .reduce((n, a) => n + Number(a.amount || 0), 0);

  return {
    rows,
    expected,
    discount,
    netExpected,
    received,
    allocations: applied,
    remaining: rest,
    advanceAmount,
    valid: leftCash === 0 && leftDisc === 0 && applied.length > 0,
    extra: leftCash,
    info: {
      ...cycle(s, start),
      end: cycle(s, end).end,
      dueDate: cycle(s, end).dueDate,
      coverage:
        (count === 1 ? "1 month" : count + " months") +
        (last > rangeEnd ? " + advance" : ""),
      balance: rest,
      ...(discount > 0 ? { discount } : {}),
      ...(advanceAmount > 0 ? { advance: advanceAmount } : {}),
    },
  };
}

export function paidThrough(s, fees) {
  if (!s?.join) return "";
  let last = "";
  for (let i = 0; i < 1200; i++) {
    let m = addMonth(s.join.slice(0, 7), i);
    if (periodPaid(s, fees, m) < Number(s.fee) || !(Number(s.fee) > 0)) break;
    last = cycle(s, m).end;
  }
  return last;
}

/**
 * Total prepaid credit covering cycles starting strictly after `now`
 * (or after the current active cycle).
 */
export function advanceCredit(s, fees, now) {
  if (!s?.join || !(Number(s.fee) > 0)) return 0;
  const currentMonth = now.slice(0, 7);
  let total = 0;
  for (const f of fees) {
    if (f.voided || f.student !== s.id) continue;
    for (const a of allocations(f)) {
      if (cycle(s, a.period).start > now && a.period > currentMonth) {
        total += Number(a.amount || 0);
      } else if (cycle(s, a.period).start > now) {
        total += Number(a.amount || 0);
      }
    }
  }
  return total;
}

export function paymentStatus(f, info = null) {
  if (f.voided) return "Void";
  const bal = Number((info?.balance ?? f.info?.balance) ?? 0);
  const adv = Number((info?.advance ?? f.info?.advance) ?? 0);
  if (bal > 0) return "Partially paid";
  if (adv > 0) return "Advance";
  return "Paid";
}
