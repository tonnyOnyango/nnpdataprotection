import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";

export interface AttendanceSheetOptions {
  department: string;
  course?: string;
  title?: string;
  date?: string;
  purposes?: string[];
  /** Pre-filled trainees; when empty a blank sheet with ruled rows is produced. */
  rows?: { full_name: string; id_number: string; course?: string }[];
  blankRows?: number;
  portalUrl?: string;
}

/**
 * Consent attendance / signing sheet.
 *
 * Printed, signed by trainees at the class, then scanned back in as the
 * evidence attached to a bulk consent import (DPA 2019 record of consent).
 */
export const generateAttendanceSheetPdf = async (
  opts: AttendanceSheetOptions,
): Promise<Blob> => {
  const portalUrl = opts.portalUrl || "https://nnpdataprotection.lovable.app";
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const left = 14;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("THE NYAMIRA NATIONAL POLYTECHNIC", pageW / 2, 16, { align: "center" });
  doc.setFontSize(10);
  doc.text(opts.title || "TRAINEE DATA PROTECTION CONSENT — SIGNING SHEET", pageW / 2, 22, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Department: ${opts.department || "…………………………"}`, left, 31);
  doc.text(`Course: ${opts.course || "…………………………"}`, left, 36);
  doc.text(`Date: ${opts.date || new Date().toISOString().slice(0, 10)}`, pageW - 60, 31);

  const purposeText = opts.purposes?.length
    ? opts.purposes.join("; ")
    : "Academic records; Government reporting; Photos & videos";
  const intro = doc.splitTextToSize(
    `By signing below I confirm that I have read the trainee privacy notice and consent, under the Data Protection Act 2019 (Kenya), to The Nyamira National Polytechnic processing my personal data for: ${purposeText}. I understand I may withdraw consent at any time through the Data Protection Portal without affecting the lawfulness of prior processing.`,
    pageW - left * 2 - 34,
  );
  doc.text(intro, left, 44);

  try {
    const qr = await QRCode.toDataURL(portalUrl, { margin: 0, width: 240 });
    doc.addImage(qr, "PNG", pageW - left - 28, 41, 28, 28);
    doc.setFontSize(7);
    doc.text("Scan to manage or", pageW - left - 28, 72);
    doc.text("withdraw consent", pageW - left - 28, 75);
    doc.setFontSize(9);
  } catch {
    /* QR is optional */
  }

  const filled = opts.rows?.length
    ? opts.rows.map((r, i) => [
        String(i + 1),
        r.full_name,
        r.id_number,
        r.course || opts.course || "",
        "",
        "",
      ])
    : Array.from({ length: opts.blankRows ?? 25 }, (_, i) => [String(i + 1), "", "", "", "", ""]);

  autoTable(doc, {
    startY: 80,
    head: [["#", "Full name", "Admission no.", "Course", "Consent (Y/N)", "Signature"]],
    body: filled,
    styles: { fontSize: 8, cellPadding: 2.2, minCellHeight: 8 },
    headStyles: { fillColor: [23, 58, 94], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 45 },
      2: { cellWidth: 30 },
      3: { cellWidth: 45 },
      4: { cellWidth: 20 },
    },
    margin: { left, right: left },
  });

  const endY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
  doc.setFontSize(9);
  doc.text("Trainer / Officer name: ……………………………………", left, endY);
  doc.text("Signature: ……………………………", pageW - 80, endY);
  doc.setFontSize(7);
  doc.text(
    "Data Protection Office, The Nyamira National Polytechnic • Retain this signed sheet; scan and attach it to the consent batch in the portal.",
    left,
    doc.internal.pageSize.getHeight() - 10,
  );

  return doc.output("blob");
};

export const downloadAttendanceSheetPdf = async (opts: AttendanceSheetOptions) => {
  const blob = await generateAttendanceSheetPdf(opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `consent-signing-sheet-${(opts.department || "all").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};