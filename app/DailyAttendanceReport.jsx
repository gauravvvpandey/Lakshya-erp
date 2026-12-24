"use client";
import { useEffect, useState } from "react";
import { Download, Share2, MessageCircle, FileText } from "lucide-react";
import { drawDailyReport } from "./report-art";
import { canvasToPdfBlob } from "../lib/pdf-export";
import { fmt } from "./data";
import { groupName } from "./cycles";

export function parentNumber(value) {
  const phone = String(value || "").replace(/\D/g, "");
  return /^[6-9]\d{9}$/.test(phone) ? "91" + phone : /^91[6-9]\d{9}$/.test(phone) ? phone : "";
}

export function AbsenceMessages({ event, students, connected }) {
  const absent = students.filter((s) => event.marks?.[s.id] === "A");
  return (
    <div className="daily-parent-list">
      <h3>Individual absence messages</h3>
      <small className="hint">
        {connected
          ? "Only opted-in parents with valid numbers receive automatic alerts for new absences today."
          : "WhatsApp API is not configured. Open each parent's prepared message and tap Send in WhatsApp."}
      </small>
      {!absent.length && <p>No absent students to notify.</p>}
      {absent.map((s) => {
        const phone = parentNumber(s.phone);
        const status = event.delivery?.[s.id] || "Not sent";
        return (
          <div className="line" key={s.id}>
            <div>
              <b>{s.name}</b>
              <br />
              <small>
                {status === "Accepted"
                  ? "Accepted by WhatsApp"
                  : status === "Unconfirmed"
                    ? "Delivery unconfirmed — check before resending"
                    : status === "Failed"
                      ? "Automatic send failed"
                      : !phone
                        ? "Parent number missing or invalid"
                        : !s.optIn
                          ? "Parent permission not recorded"
                          : "Ready to share"}
              </small>
            </div>
            {phone && status !== "Accepted" && status !== "Unconfirmed" && (
              <a
                target="_blank"
                rel="noreferrer"
                href={
                  "https://wa.me/" +
                  phone +
                  "?text=" +
                  encodeURIComponent(
                    "Dear Parent, " +
                      s.name +
                      " was marked absent from Lakshya Educational Hub on " +
                      fmt(event.date) +
                      ". Please let us know the reason for the absence. Thank you. — Lakshya Educational Hub",
                  )
                }
              >
                <MessageCircle /> Open WhatsApp
              </a>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function DailyAttendanceReport({ event, students, connected, holidays = [], settings = null }) {
  const [file, setFile] = useState(null);
  const [pdfBlob, setPdfBlob] = useState(null);
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const holiday = holidays.find((h) => h.date === event.date) || null;
  const rows = students
    .filter((s) => ["P", "A", "U"].includes(event.marks?.[s.id]))
    .map((s) => ({ name: s.name, group: groupName(s), mark: event.marks[s.id] }))
    .sort((a, b) => a.group.localeCompare(b.group, undefined, { numeric: true }) || a.name.localeCompare(b.name));

  const filename = "Lakshya-Daily-Attendance-" + event.date + ".png";
  const pdfName = filename.replace(/\.png$/, ".pdf");

  useEffect(() => {
    let cancelled = false;
    let objectUrl;
    const logo = new Image();
    logo.src = "/brand/lockup-light.png";
    const generate = async () => {
      await logo.decode();
      await Promise.allSettled([400, 700].map((w) => document.fonts?.load(w + " 24px ReceiptManrope")));
      if (cancelled) return;
      const canvas = document.createElement("canvas");
      drawDailyReport(canvas, {
        date: event.date,
        rows,
        logo,
        holiday,
        location: settings?.location || "Kim, Surat",
        scale: 2,
      });
      const blob = await new Promise((res, rej) =>
        canvas.toBlob((b) => (b ? res(b) : rej(Error("Could not make PNG"))), "image/png"),
      );
      if (cancelled) return;
      const f = new File([blob], filename, { type: "image/png" });
      objectUrl = URL.createObjectURL(f);
      setFile(f);
      setUrl(objectUrl);
      try {
        setPdfBlob(canvasToPdfBlob(canvas, { title: `Daily Attendance ${event.date}` }));
      } catch {
        setPdfBlob(null);
      }
    };
    generate().catch(() => {
      if (!cancelled) setError("Could not generate the report. Close and reopen.");
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [event, students]);

  function downloadBlob(blob, name) {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 20000);
  }

  async function share() {
    if (!file) return;
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Lakshya daily attendance" });
        setNotice("Confirm the selected group in WhatsApp.");
        return;
      } catch (err) {
        if (err.name === "AbortError") return;
      }
    }
    downloadBlob(file, filename);
    setNotice("PNG downloaded. Attach it to your class WhatsApp group.");
  }

  return (
    <>
      {error ? (
        <p role="alert" className="error">{error}</p>
      ) : url ? (
        <img className="daily-report-preview" src={url} alt={"Daily attendance, " + fmt(event.date)} />
      ) : (
        <p role="status">Generating daily attendance report…</p>
      )}
      <div className="actions report-actions">
        <button type="button" className="primary" disabled={!file} onClick={() => downloadBlob(file, filename)}>
          <Download /> Download PNG
        </button>
        <button type="button" disabled={!pdfBlob} onClick={() => downloadBlob(pdfBlob, pdfName)}>
          <FileText /> Download PDF
        </button>
        <button type="button" disabled={!file} onClick={share}>
          <Share2 /> Share to WhatsApp
        </button>
      </div>
      <small className="hint">
        Organized by class &amp; board with attendance percentage. Contains no parent phone numbers.
      </small>
      {notice && <p role="status">{notice}</p>}
      <AbsenceMessages {...{ event, students, connected }} />
    </>
  );
}
