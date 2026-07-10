import jsPDF from "jspdf";
import QRCode from "qrcode";

/**
 * Citizen-facing consent receipt.
 *
 * Regenerates on demand so that after a per-purpose withdrawal, the receipt
 * clearly shows which purposes are still active, which were withdrawn (with
 * the reason and timestamp), and — if every purpose has been withdrawn — that
 * the whole consent record is no longer in force.
 */
export interface ConsentReceiptRecord {
  id: string;
  full_name: string;
  subject_role: string | null;
  department?: string | null;
  language?: "en" | "sw" | null;
  status: string; // 'active' | 'withdrawn' | ...
  created_at: string;
  purposes: string[];
  active_purposes?: string[] | null;
  withdrawn_purposes?: string[] | null;
  withdrawn_at?: string | null;
  withdrawal_reason?: string | null;
  event?: {
    name: string;
    event_date: string;
    location?: string | null;
  } | null;
}

const fmtDate = (iso?: string | null) => {
  if (!iso) return "";
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};

export const generateConsentReceiptPdf = async (
  rec: ConsentReceiptRecord,
  portalUrl = "https://nnpdataprotection.lovable.app",
): Promise<Blob> => {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 15;
  const right = pageW - 15;
  const width = right - left;

  const active = rec.active_purposes
    ?? rec.purposes.filter((p) => !(rec.withdrawn_purposes || []).includes(p));
  const withdrawn = rec.withdrawn_purposes || [];
  const fullyWithdrawn = rec.status === "withdrawn" || (rec.purposes.length > 0 && active.length === 0);

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("THE NYAMIRA NATIONAL POLYTECHNIC", pageW / 2, 18, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Data Protection Office — Consent Receipt", pageW / 2, 23, { align: "center" });
  doc.setDrawColor(150);
  doc.line(left, 27, right, 27);

  let y = 34;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    fullyWithdrawn ? "Consent WITHDRAWN" : "Consent in force (with any partial withdrawals below)",
    left, y,
  );
  y += 6;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  const info: [string, string][] = [
    ["Receipt reference", rec.id],
    ["Full name", rec.full_name],
    ["Role", rec.subject_role || "—"],
    ["Department", rec.department || "—"],
    ["Granted at", fmtDate(rec.created_at)],
  ];
  if (rec.event) {
    info.push(["Training / event", `${rec.event.name} — ${fmtDate(rec.event.event_date)}${rec.event.location ? ` • ${rec.event.location}` : ""}`]);
  }
  for (const [k, v] of info) {
    doc.setFont("helvetica", "bold"); doc.text(`${k}:`, left, y);
    doc.setFont("helvetica", "normal");
    const lines = doc.splitTextToSize(v, width - 45);
    doc.text(lines, left + 42, y);
    y += lines.length * 4.5 + 1;
  }

  y += 3;
  doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text("Purposes still in force", left, y); y += 5;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  if (active.length === 0) {
    doc.setTextColor(160, 0, 0);
    doc.text("• None — every purpose on this consent has been withdrawn.", left + 2, y);
    doc.setTextColor(0); y += 5;
  } else {
    for (const p of active) {
      const lines = doc.splitTextToSize(`• ${p}`, width - 4);
      doc.text(lines, left + 2, y); y += lines.length * 4.5;
    }
  }

  y += 3;
  doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text("Withdrawn purposes", left, y); y += 5;
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  if (withdrawn.length === 0) {
    doc.text("• None recorded.", left + 2, y); y += 5;
  } else {
    for (const p of withdrawn) {
      const lines = doc.splitTextToSize(`• ${p}   (no longer processed)`, width - 4);
      doc.setTextColor(140, 0, 0);
      doc.text(lines, left + 2, y);
      doc.setTextColor(0);
      y += lines.length * 4.5;
    }
  }

  if (withdrawn.length > 0 || fullyWithdrawn) {
    y += 3;
    doc.setFont("helvetica", "bold"); doc.setFontSize(10);
    doc.text("Withdrawal details", left, y); y += 5;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9);
    doc.text(`Recorded at: ${fmtDate(rec.withdrawn_at) || "—"}`, left + 2, y); y += 4.5;
    const reason = rec.withdrawal_reason || "No reason recorded.";
    const rLines = doc.splitTextToSize(`Reason: ${reason}`, width - 4);
    doc.text(rLines, left + 2, y); y += rLines.length * 4.5;
  }

  // QR code to the public portal for further actions
  try {
    const qr = await QRCode.toDataURL(portalUrl, { margin: 1, width: 320 });
    const size = 28;
    doc.addImage(qr, "PNG", right - size, pageH - size - 20, size, size);
    doc.setFontSize(7);
    doc.text("Scan to visit portal", right - size / 2, pageH - 18 + 2, { align: "center" });
  } catch { /* noop */ }

  // Footer
  doc.setDrawColor(180);
  doc.line(left, pageH - 12, right, pageH - 12);
  doc.setFontSize(7);
  doc.setTextColor(110);
  doc.text(
    `Receipt generated ${new Date().toLocaleString()} • Kenya Data Protection Act, 2019 • ${portalUrl}`,
    left, pageH - 8,
  );
  doc.setTextColor(0);

  return doc.output("blob");
};

export const downloadConsentReceiptPdf = async (
  rec: ConsentReceiptRecord,
  portalUrl?: string,
) => {
  const blob = await generateConsentReceiptPdf(rec, portalUrl);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `consent-receipt-${rec.id.slice(0, 8)}.pdf`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};