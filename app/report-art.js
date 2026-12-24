import { money, fmt } from "./data.js";

export const W = 1080;
export const H = 1520;
const ink = "#fbf6f0";
const muted = "#e6ddd1";
const subtle = "#cec4b7";
const gold = "#f6dba1";
const green = "#a8f0d5";
const red = "#ffc5d1";
const amber = "#ffdf9a";

function art(c, height = H) {
  const lin = (x, y, X, Y, stops) => {
    const g = c.createLinearGradient(x, y, X, Y);
    stops.forEach(([n, s]) => g.addColorStop(n, s));
    return g;
  };
  const radial = (x, y, r, stops) => {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    stops.forEach(([n, s]) => g.addColorStop(n, s));
    return g;
  };
  const box = (x, y, w, h, r, fill, stroke = null, sw = 1.5) => {
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = sw;
      c.stroke();
    }
  };
  const txt = (s, x, y, size = 30, col = ink, weight = 700, align = "left", max = 950) => {
    c.save();
    c.font = weight + " " + size + "px ReceiptManrope, system-ui, sans-serif";
    c.textAlign = align;
    c.fillStyle = col;
    c.fillText(String(s ?? ""), x, y, max);
    c.restore();
  };
  const tag = (s, x, y, col = subtle, align = "left", max = 480) =>
    txt(String(s).toUpperCase(), x, y, 18, col, 700, align, max);
  const line = (x, y, X, Y, color = "#ffffff35", w = 1.4) => {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  };
  const disc = (x, y, r, col) => {
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fillStyle = col;
    c.fill();
  };
  const glass = (x, y, w, h, r = 34, kind = "normal") => {
    c.save();
    c.shadowColor = "#110d0955";
    c.shadowBlur = 34;
    c.shadowOffsetY = 12;
    const fill = lin(x, y, x + w, y + h, [
      [0, kind === "hero" ? "#c6b8a544" : "#d5c8b634"],
      [0.44, "#48423d85"],
      [1, kind === "hero" ? "#342d28a4" : "#39332e94"],
    ]);
    box(x, y, w, h, r, fill);
    c.restore();
    box(
      x,
      y,
      w,
      h,
      r,
      lin(x, y, x + w, y + h, [
        [0, "#ffffff16"],
        [0.48, "#ffffff00"],
        [1, "#d1b79318"],
      ]),
      lin(x, y, x + w, y + h, [
        [0, "#f9f3eba0"],
        [0.42, "#efe5d82e"],
        [1, "#dcc9ae72"],
      ]),
      1.8,
    );
    c.save();
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.clip();
    c.fillStyle = radial(x + 55, y + 10, Math.min(w, 390), [
      [0, "#f4e5d128"],
      [1, "#f4e5d100"],
    ]);
    c.fillRect(x, y, w, h);
    c.restore();
  };

  function bg() {
    c.fillStyle = lin(0, 0, W, height, [
      [0, "#5b493b"],
      [0.42, "#463d37"],
      [1, "#24211e"],
    ]);
    c.fillRect(0, 0, W, height);
    for (const [x, y, r, a] of [
      [1030, 140, 680, "#baaf9f88"],
      [90, height - 80, 760, "#997e59ba"],
      [670, height + 20, 720, "#6b584999"],
    ]) {
      c.fillStyle = radial(x, y, r, [
        [0, a],
        [1, a.slice(0, 7) + "00"],
      ]);
      c.fillRect(0, 0, W, height);
    }
    const shapes = [
      [[-70, 120], [300, 1040], [750, 90], [1160, 420], "#d1c0a750", "#c0ae9512"],
      [[-80, 640], [330, 1450], [820, 1280], [1160, 5], "#eed8b836", "#b0987609"],
      [[-90, 1330], [330, 630], [790, 1530], [1140, 1080], "#e8d5bb48", "#b8986b14"],
    ];
    for (const [a, b, d, e, one, two] of shapes) {
      c.beginPath();
      c.moveTo(...a);
      c.bezierCurveTo(...b, ...d, ...e);
      c.lineTo(1200, height + 80);
      c.lineTo(-100, height + 80);
      c.closePath();
      c.fillStyle = lin(0, 0, W, height, [
        [0, one],
        [0.62, two],
        [1, "#75421b1e"],
      ]);
      c.fill();
      c.beginPath();
      c.moveTo(...a);
      c.bezierCurveTo(...b, ...d, ...e);
      c.strokeStyle = "#f7ecdd52";
      c.lineWidth = 1.4;
      c.stroke();
    }
    for (let i = 0; i < 24; i++) {
      c.beginPath();
      c.moveTo(427, 650 + i * 3.4);
      c.bezierCurveTo(742, 400 + i * 2.7, 864, 680 - i * 3.0, 1100, 230 + i * 6.4);
      c.strokeStyle = i % 6 === 0 ? "#eedca13a" : "#f5e8d524";
      c.lineWidth = 0.8;
      c.stroke();
    }
  }

  function ring(x, y, r, percent) {
    const safePct = Math.max(0, Math.min(100, Math.round(percent)));
    c.lineWidth = 13;
    c.strokeStyle = "#ffffff26";
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.stroke();
    c.lineCap = "round";
    c.strokeStyle = lin(x - r, y - r, x + r, y + r, [
      [0, "#d9ad65"],
      [0.46, "#fff0c9"],
      [1, "#dfb56d"],
    ]);
    c.beginPath();
    c.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * safePct) / 100);
    c.stroke();
    c.lineCap = "butt";
    txt(safePct + "%", x, y + 12, 38, gold, 700, "center", 125);
  }

  function seal(x, y) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    for (let i = 0; i <= 720; i++) {
      let a = (i * Math.PI) / 360;
      let r = 69 + 2.8 * Math.cos(a * 24);
      let X = Math.cos(a) * r;
      let Y = Math.sin(a) * r;
      i === 0 ? c.moveTo(X, Y) : c.lineTo(X, Y);
    }
    c.closePath();
    c.shadowColor = "#1b151099";
    c.shadowBlur = 25;
    c.shadowOffsetY = 9;
    c.fillStyle = lin(-70, -60, 70, 75, [
      [0, "#b68749"],
      [0.36, "#ffe6ab"],
      [0.62, "#fff7dc"],
      [1, "#c99652"],
    ]);
    c.fill();
    c.shadowColor = "transparent";
    c.beginPath();
    c.arc(0, 0, 57, 0, Math.PI * 2);
    c.strokeStyle = "#54463c";
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.moveTo(-23, -1);
    c.lineTo(-7, 15);
    c.lineTo(27, -19);
    c.lineWidth = 9;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#39332e";
    c.stroke();
    c.restore();
  }

  return { lin, radial, box, txt, tag, line, disc, glass, bg, ring, seal };
}

export function drawReport(
  canvas,
  { type, data, student, logo, word, signature, brand = "Lakshya", tagline = "A Legacy to Excellence", location = "Kim, Surat", terms = "Fees are non-refundable and non-transferable.", scale = 2 },
) {
  canvas.width = W * scale;
  canvas.height = H * scale;
  const c = canvas.getContext("2d");
  c.save();
  c.scale(scale, scale);

  const { lin, box, txt, tag, line, disc, glass, bg, ring, seal } = art(c, H);
  const isFee = type === "fee";
  const isAtt = type === "attendance";
  const isTest = type === "test";
  const e = data.event || {};
  const info = data.info || {};
  const log = data.log || {};
  const summary = data.summary || {};
  const historyPoints = Array.isArray(data.trend) ? data.trend : [];

  const score = isTest && e.scores?.[student.id] !== undefined ? e.scores[student.id] : null;
  const graded = isTest && score !== null && score !== "" && score !== "A" && Number.isFinite(Number(score)) && Number(e.max) > 0;
  const pct = graded ? Math.round((Number(score) * 100) / Number(e.max)) : null;
  const rate = isAtt && log.count ? Math.round((log.present * 100) / log.count) : null;
  const subject = isTest ? String(e.name || "Test").split(" · ")[0] : "";
  const topic = isTest ? String(e.name || "").split(" · ").slice(1).join(" · ") : "";
  const reportDate = isFee ? e.number || "REC-" + String(e.seq).padStart(6, "0") : isAtt ? log.month : fmt(e.date);
  const partial = isFee && Number(info.balance) > 0;
  const advance = isFee && Number(info.advance) > 0;
  const voided = isFee && Boolean(e.voided);
  const discount = isFee ? Number(e.discount || info.discount || 0) : 0;

  const longDate = (d) =>
    d
      ? new Date(d + "T12:00:00Z").toLocaleDateString("en-IN", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "Asia/Kolkata",
        })
      : "—";
  const safeMoney = (x) => (x == null || !Number.isFinite(Number(x)) ? "—" : money(x));

  bg();
  if (logo && brand === "StudyBox") {
    const w = logo.naturalWidth || logo.width;
    const h = logo.naturalHeight || logo.height;
    const cut = Math.round(0.304 * w);
    const lw = 338;
    const lh = (lw * h) / w;
    c.drawImage(logo, 0, 0, cut, h, 36, 25, (lw * cut) / w, lh);
    c.drawImage(word || logo, cut, 0, w - cut, h, 36 + (lw * cut) / w, 25, (lw * (w - cut)) / w, lh);
  } else if (logo) {
    const w = logo.naturalWidth || logo.width;
    const h = logo.naturalHeight || logo.height;
    const sc = Math.min(350 / w, 118 / h);
    c.drawImage(logo, 54, 24, w * sc, h * sc);
  } else {
    txt(brand, 54, 92, 48);
  }

  tag(isFee ? "Fee Receipt" : isAtt ? "Monthly Attendance" : "Academic Test Report", 1025, 60, gold, "right", 520);
  txt(reportDate, 1025, 98, 28, ink, 700, "right", 500);
  line(54, 148, 1026, 148, "#ffffff2a");
  tag(
    isFee ? (voided ? "Voided Receipt" : "Official Payment Record") : isAtt ? "Individual Student Register" : e.examType || "Individual Assessment",
    54,
    178,
    subtle,
  );

  // HERO CARD
  glass(42, 200, 996, 326, 38, "hero");
  if (isFee) {
    tag(voided ? "Voided Payment" : "Amount Received", 82, 253);
    txt(safeMoney(e.amount), 77, 368, 104, ink, 700, "left", 680);
    if (voided || partial || info.balance == null) {
      disc(885, 320, 71, voided ? "#ffc5d1" : "#f6dba1");
      disc(885, 320, 60, "#433b35");
      txt(voided ? "×" : partial ? "½" : "✓", 885, 344, 62, voided ? red : gold, 700, "center");
    } else {
      seal(885, 320);
    }
    tag(
      voided ? "Void" : partial ? "Partial Payment" : advance ? "Paid + Advance" : info.balance == null ? "Received" : "Period Paid",
      885,
      421,
      voided ? red : gold,
      "center",
      240,
    );
    line(82, 438, 998, 438);
    tag("Payment Date", 82, 470);
    txt(longDate(e.date), 82, 500, 26, ink, 700, "left", 640);
    tag("Payment Mode", 885, 470, subtle, "center");
    txt(e.mode || "—", 885, 500, 26, ink, 700, "center", 195);
  } else if (isAtt) {
    tag("Days Present", 82, 253);
    txt(log.present ?? 0, 79, 368, 106);
    txt(" / " + (log.count ?? 0) + " marked", 240, 358, 40, muted, 700, "left", 495);
    if (rate === null) {
      disc(885, 326, 72, "#ffffff18");
      txt("—", 885, 343, 43, gold, 700, "center");
    } else ring(885, 326, 72, rate);
    tag("Attendance Rate", 885, 430, gold, "center", 215);
    line(82, 438, 998, 438);
    tag("Present", 82, 470, green);
    txt((log.present ?? 0) + " days", 82, 500, 26);
    tag("Absent", 340, 470, red);
    txt((log.absent ?? Math.max(0, (log.count ?? 0) - (log.present ?? 0))) + " days", 340, 500, 26);
    tag("Holidays", 615, 470, amber);
    txt((log.holidays ?? 0) + " days", 615, 500, 26);
    tag("Unmarked", 885, 470, subtle, "center");
    txt((log.unmarked ?? 0) + " days", 885, 500, 26, ink, 700, "center");
  } else {
    tag(subject, 82, 253, subtle, "left", 660);
    txt(graded ? score : score === "A" ? "Absent" : "Pending", 79, 368, graded ? 108 : 64, ink, 700, "left", 650);
    if (graded) txt(" / " + e.max, Math.max(245, String(score).length * 64 + 105), 358, 48, muted, 700, "left", 460);
    if (pct === null) {
      disc(885, 326, 72, "#ffffff18");
      txt("—", 885, 343, 43, gold, 700, "center");
    } else ring(885, 326, 72, pct);
    tag("Percentage", 885, 430, gold, "center");
    line(82, 438, 998, 438);
    tag("Assessment Topic", 82, 470);
    txt(topic || subject, 82, 500, 26, ink, 700, "left", 660);
    tag("Status", 885, 470, subtle, "center");
    txt(graded ? "Graded" : score === "A" ? "Absent" : "Pending", 885, 500, 26, ink, 700, "center", 210);
  }

  // DETAIL GLASS CARD
  glass(42, 542, 996, 850, 38);
  tag("Student Details", 82, 592);
  txt(isFee ? e.name || student.name : student.name, 80, 654, 48, ink, 700, "left", 860);
  const studentGroup = student.grade ? ["Class " + student.grade, student.board].filter(Boolean).join(" · ") : student.batch;
  txt([isFee ? e.group || studentGroup : studentGroup, student.id || e.student].filter(Boolean).join("  ·  "), 82, 700, 27, muted, 400, "left", 916);
  line(82, 730, 998, 730, "#f8efe338");

  if (isFee) {
    const rows = [
      ["Coverage Period", info.coverage || "1 month"],
      ["Tuition Dates", info.start && info.end ? fmt(info.start) + " – " + fmt(info.end) : e.period || "—"],
      ["Next Due Date", info.dueDate ? fmt(info.dueDate) : "—"],
      ...(discount > 0 ? [["Discount / Concession", money(discount)]] : []),
      ...(advance > 0 ? [["Advance Credit Applied", money(advance)]] : []),
      ["Remaining Balance", voided ? "Voided" : safeMoney(info.balance)],
    ];
    const rowStep = rows.length > 4 ? 62 : 76;
    rows.forEach(([k, v], i) => {
      const y = 782 + i * rowStep;
      txt(k, 82, y, 27, muted, 400, "left", 380);
      txt(v, 998, y, 28, k.includes("Discount") || k.includes("Advance") ? gold : ink, 700, "right", 520);
      if (i < rows.length - 1) line(82, y + 20, 998, y + 20, "#ffffff22");
    });

    const boxY = 1132;
    box(80, boxY, 920, 82, 22, lin(80, boxY, 1000, boxY + 82, [[0, "#c5a5785c"], [1, "#f0dbbd22"]]), "#ebdac26b");
    tag("Tuition Paid Through", 106, boxY + 34, muted);
    txt(
      voided ? "Voided" : info.till ? longDate(info.till) : info.unverified ? "Opening balance unverified" : info.balance == null ? "Not recorded" : "No fully paid cycle",
      974,
      boxY + 52,
      33,
      ink,
      700,
      "right",
      500,
    );
    if (e.note) {
      tag("Note", 82, 1255, gold);
      txt(String(e.note).slice(0, 72), 82, 1288, 22, ink, 400, "left", 610);
    }
    tag("Terms & Conditions", 82, e.note ? 1325 : 1265, muted);
    txt(String(terms).slice(0, 56), 82, e.note ? 1356 : 1300, 22, muted, 400, "left", 620);
  } else if (isAtt) {
    txt("Monthly Calendar", 82, 782, 32);
    for (const [x, col, label] of [
      [410, green, "Present"],
      [548, red, "Absent"],
      [675, amber, "Holiday"],
      [810, "#cfc9c1", "Unmarked"],
    ]) {
      disc(x, 772, 6, col);
      txt(label, x + 13, 779, 18, muted, 400, "left", 110);
    }
    const y0 = 846;
    const x0 = 82;
    const cell = 132.14;
    const gap = 9;
    const w = cell - gap;
    ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].forEach((day, i) =>
      tag(day, x0 + i * cell + w / 2, 826, subtle, "center"),
    );
    const [year, month] = log.period.split("-").map(Number);
    const start = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
    const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const rowCount = Math.ceil((start + last) / 7);
    const step = rowCount === 6 ? 53 : 64;
    const h = step - 10;
    const statusByDay = new Map(
      (log.calendarDays || log.days || []).map((d) => [Number(d.date.slice(-2)), d.status]),
    );
    for (let n = 1; n <= last; n++) {
      const i = start + n - 1;
      const x = x0 + (i % 7) * cell;
      const y = y0 + Math.floor(i / 7) * step;
      const st = statusByDay.get(n) || "U";
      const fill =
        st === "A" ? "#aa53625e" : st === "P" ? "#6baca15a" : st === "H" ? "#9b733455" : st === "NE" ? "#ffffff05" : "#ffffff12";
      const stroke =
        st === "A" ? "#ffc5d152" : st === "P" ? "#b8f2d152" : st === "H" ? "#f0cf8e5a" : "#ffffff24";
      const col = st === "A" ? red : st === "P" ? green : st === "H" ? amber : st === "NE" ? "#8c8276" : subtle;
      box(x, y, w, h, 13, fill, stroke);
      txt(n, x + w / 2, y + h / 2 + 8, 24, col, 700, "center");
    }
    line(82, 1188, 998, 1188, "#ffffff35");
    tag("Absent Dates", 82, 1222, red);
    const missed = (log.days || []).filter((d) => d.status === "A").map((d) => d.date.slice(-2));
    const chunks = [];
    for (let i = 0; i < missed.length; i += 14) chunks.push(missed.slice(i, i + 14).join(" · "));
    if (chunks.length) chunks.slice(0, 3).forEach((v, i) => txt(v, 82, 1255 + i * 28, 22, ink, 700, "left", 610));
    else txt("None recorded", 82, 1258, 25, ink);
    txt("Holidays and unmarked days are excluded from attendance %.", 82, 1362, 20, muted, 400, "left", 620);
  } else {
    txt("Performance Overview", 82, 782, 32);
    tag("Student Score", 82, 836, muted);
    txt(graded ? score + " / " + e.max + " (" + pct + "%)" : score === "A" ? "Absent" : "Pending", 998, 836, 29, ink, 700, "right");
    box(82, 853, 916, 20, 10, "#ffffff20");
    if (graded && pct > 0) box(82, 853, 916 * Math.min(1, pct / 100), 20, 10, lin(82, 853, 998, 873, [[0, "#c8a468"], [1, "#f6e5c3"]]));

    const avg = summary.avg == null ? null : Number(summary.avg);
    tag("Class Average", 82, 916, muted);
    txt(avg == null ? "—" : avg + "%", 998, 916, 29, ink, 700, "right");
    box(82, 933, 916, 20, 10, "#ffffff20");
    if (avg > 0) box(82, 933, 916 * Math.min(1, avg / 100), 20, 10, lin(82, 933, 998, 953, [[0, "#8f8170"], [1, "#cbbca8"]]));

    box(82, 982, 292, 92, 18, "#ffffff09", "#ffffff32");
    box(394, 982, 292, 92, 18, "#ffffff09", "#ffffff32");
    box(706, 982, 292, 92, 18, "#ffffff09", "#ffffff32");
    const diff = graded && avg !== null ? Math.round((pct - avg) * 10) / 10 : null;
    tag("Highest", 104, 1016, muted);
    txt(summary.high != null ? `${summary.high}/${e.max}` : "—", 104, 1054, 29, gold);
    tag("Lowest", 416, 1016, muted);
    txt(summary.low != null ? `${summary.low}/${e.max}` : "—", 416, 1054, 29, ink);
    tag("vs Average", 728, 1016, muted);
    txt(diff === null ? "—" : (diff > 0 ? "+" : "") + diff + " pts", 728, 1054, 27, diff === null ? muted : diff >= 0 ? green : red);

    // Historical performance mini-chart when available
    if (historyPoints.length >= 2) {
      tag("Recent Score Trend", 82, 1114, gold);
      const chartX = 82, chartY = 1126, chartW = 916, chartH = 72;
      box(chartX, chartY, chartW, chartH, 14, "#1e1a1755", "#ffffff22");
      const pts = historyPoints.slice(-6);
      const stepX = chartW / Math.max(pts.length, 1);
      c.beginPath();
      pts.forEach((pt, idx) => {
        const px = chartX + stepX * idx + stepX / 2;
        const py = chartY + chartH - 16 - (Math.max(0, Math.min(100, pt.pct)) / 100) * (chartH - 30);
        idx === 0 ? c.moveTo(px, py) : c.lineTo(px, py);
      });
      c.strokeStyle = gold;
      c.lineWidth = 3;
      c.stroke();
      pts.forEach((pt, idx) => {
        const px = chartX + stepX * idx + stepX / 2;
        const py = chartY + chartH - 16 - (Math.max(0, Math.min(100, pt.pct)) / 100) * (chartH - 30);
        disc(px, py, 5.5, gold);
        txt(Math.round(pt.pct) + "%", px, py - 9, 14, ink, 700, "center", 72);
      });
    }

    line(82, 1218, 998, 1218, "#ffffff35");
    tag("Teacher Remarks", 82, 1252, gold);
    const remark = e.remarks?.[student.id] || (graded ? "Review errors and revise the topic before the next assessment." : score === "A" ? "Student was absent for this assessment." : "Result pending marks entry.");
    txt(String(remark).slice(0, 62), 82, 1288, 22, ink, 400, "left", 615);
    if (String(remark).length > 62) txt(String(remark).slice(62, 126), 82, 1318, 22, ink, 400, "left", 615);
  }

  // Authorized Signature Plate
  const sigX = 748, sigY = 1234, sw = 250, sh = 136;
  if (signature && !voided) {
    box(sigX, sigY, sw, sh, 20, lin(sigX, sigY, sigX + sw, sigY + sh, [[0, "#fdf9f4eb"], [1, "#f0e6d7d9"]]), "#fcf7f1b0");
    const iw = 148;
    const ih = Math.min(82, (iw * (signature.naturalHeight || signature.height || 1)) / (signature.naturalWidth || signature.width || 1));
    c.drawImage(signature, sigX + (sw - iw) / 2, sigY + 10, iw, ih);
    line(sigX + 18, sigY + 98, sigX + sw - 18, sigY + 98, "#a9967b88");
    txt("Authorized signatory", sigX + sw / 2, sigY + 123, 17, "#5a483a", 700, "center", 226);
  }

  if (voided) {
    c.save();
    c.translate(540, 840);
    c.rotate(-0.35);
    txt("VOID", 0, 40, 180, "#ffc5d1a8", 700, "center", 850);
    c.restore();
  }

  line(54, 1430, 1026, 1430, "#ffffff29");
  txt(tagline, 54, 1474, 24, ink, 700);
  txt(`${brand}  ·  ${location}`, 1026, 1474, 22, muted, 400, "right");
  c.restore();
}

export function dailyReportSize(rows, groupCount = 1) {
  const present = rows.filter((s) => s.mark === "P").length;
  const absent = rows.filter((s) => s.mark === "A").length;
  const unmarked = rows.filter((s) => s.mark === "U").length;
  const sectionRows = [present, absent, ...(unmarked ? [unmarked] : [])];
  const groupsHeight = Math.max(1, groupCount) * 44;
  return {
    width: W,
    height: Math.max(
      1080,
      460 + groupsHeight + sectionRows.reduce((sum, n) => sum + 116 + Math.max(1, Math.ceil(n / 2)) * 54, 0) + 120,
    ),
  };
}

export function drawDailyReport(canvas, { date, rows, logo, holiday = null, location = "Kim, Surat", scale = 2 }) {
  const groupsMap = new Map();
  for (const r of rows) {
    const key = r.group || "Unassigned";
    if (!groupsMap.has(key)) groupsMap.set(key, { group: key, total: 0, P: 0, A: 0, U: 0 });
    const g = groupsMap.get(key);
    g.total++;
    if (r.mark === "P") g.P++;
    else if (r.mark === "A") g.A++;
    else g.U++;
  }
  const groupSummary = Array.from(groupsMap.values()).sort((a, b) =>
    a.group.localeCompare(b.group, undefined, { numeric: true }),
  );
  const { height } = dailyReportSize(rows, groupSummary.length);
  canvas.width = W * scale;
  canvas.height = height * scale;
  const c = canvas.getContext("2d");
  c.save();
  c.scale(scale, scale);

  const { bg, glass, tag, txt, line, disc, box } = art(c, height);
  const present = rows.filter((s) => s.mark === "P");
  const absent = rows.filter((s) => s.mark === "A");
  const unmarked = rows.filter((s) => s.mark === "U");
  const markedTotal = present.length + absent.length;
  const pct = markedTotal ? Math.round((present.length * 100) / markedTotal) + "%" : "—";

  bg();
  if (logo) {
    const w = logo.naturalWidth || logo.width;
    const h = logo.naturalHeight || logo.height;
    const sc = Math.min(340 / w, 110 / h);
    c.drawImage(logo, 54, 26, w * sc, h * sc);
  }
  tag("DAILY ATTENDANCE REGISTER", 1026, 62, gold, "right");
  txt(fmt(date), 1026, 99, 28, ink, 700, "right");
  line(54, 144, 1026, 144);
  txt("Daily attendance report", 54, 212, 48, ink, 700);
  tag(holiday ? `Holiday: ${holiday.name}` : `Attendance Rate: ${pct}  ·  ${markedTotal} marked`, 56, 248, holiday ? amber : muted);

  const stats = [
    ["Total", rows.length, ink],
    ["Present", present.length, green],
    ["Absent", absent.length, red],
    ["Rate", pct, gold],
  ];
  stats.forEach(([label, n, color], i) => {
    const x = 54 + i * 246;
    glass(x, 276, 232, 118, 24, "hero");
    tag(label, x + 22, 310, color);
    txt(n, x + 22, 366, 42, color, 700);
  });

  // Class & batch summary breakdown
  let y = 418;
  const sumH = 74 + Math.max(1, groupSummary.length) * 38;
  glass(54, y, 972, sumH, 24);
  tag("CLASS & BOARD BREAKDOWN", 82, y + 36, gold);
  tag("P / A / U  ·  %", 994, y + 36, muted, "right");
  line(80, y + 50, 998, y + 50);
  groupSummary.forEach((g, idx) => {
    const ry = y + 84 + idx * 38;
    const gm = g.P + g.A;
    const gp = gm ? Math.round((g.P * 100) / gm) + "%" : "—";
    txt(g.group, 82, ry, 22, ink, 700, "left", 580);
    txt(`${g.P}P · ${g.A}A${g.U ? ` · ${g.U}U` : ""}   (${gp})`, 994, ry, 22, gold, 700, "right", 360);
  });
  y += sumH + 22;

  const sections = [
    ["Present students", present, green],
    ["Absent students", absent, red],
    ...(unmarked.length ? [["Unmarked students", unmarked, amber]] : []),
  ];
  for (const [label, list, color] of sections) {
    const h = 112 + Math.max(1, Math.ceil(list.length / 2)) * 54;
    glass(54, y, 972, h, 26);
    disc(84, y + 39, 7, color);
    txt(label, 102, y + 48, 30, color, 700);
    txt(list.length, 991, y + 48, 28, color, 700, "right");
    line(80, y + 68, 1000, y + 68);
    if (!list.length) txt("None", 84, y + 108, 24, muted, 400);
    list.forEach((s, i) => {
      const x = 84 + (i % 2) * 465;
      const yy = y + 104 + Math.floor(i / 2) * 54;
      txt(s.name, x, yy, 25, ink, 700, "left", 438);
      txt(s.group || "Class not assigned", x, yy + 22, 17, muted, 400, "left", 438);
    });
    y += h + 16;
  }

  line(54, height - 72, 1026, height - 72);
  txt("A Legacy to Excellence", 54, height - 31, 24, ink, 700);
  txt(`Lakshya  ·  ${location}`, 1026, height - 31, 22, muted, 400, "right");
  c.restore();
}
