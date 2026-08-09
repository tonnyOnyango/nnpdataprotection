import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { COHORT_COPY, type Cohort } from "@/lib/consentPackContent";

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
  cohort?: Cohort;
  /** Prepend the consent summary / explanation page (full consent pack). */
  includeSummary?: boolean;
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
  const cohort: Cohort = opts.cohort || "trainee";
  const copy = COHORT_COPY[cohort];
  const isTrainer = cohort === "trainer";
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 14;
  const purposeList = opts.purposes?.length
    ? opts.purposes
    : ["Academic records", "Government reporting", "Photos & videos"];

  if (opts.includeSummary) {
    let y = 16;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text("THE NYAMIRA NATIONAL POLYTECHNIC", pageW / 2, y, { align: "center" });
    y += 6;
    doc.setFontSize(10);
    doc.text(copy.title, pageW / 2, y, { align: "center" });
    y += 5;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Consent summary and explanation — Data Protection Act, 2019 (Kenya)", pageW / 2, y, { align: "center" });
    y += 8;

    const body = (text: string, indent = 0) => {
      const lines = doc.splitTextToSize(text, pageW - left * 2 - indent);
      if (y + lines.length * 4 > pageH - 18) { doc.addPage(); y = 18; }
      doc.text(lines, left + indent, y);
      y += lines.length * 4 + 1;
    };
    const heading = (text: string) => {
      y += 3;
      if (y > pageH - 24) { doc.addPage(); y = 18; }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.text(text, left, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      y += 4.5;
    };

    doc.setFontSize(8.5);
    body(copy.intro);

    heading("1. Who is responsible");
    body("Data controller: The Nyamira National Polytechnic, P.O. Box 8-40500, Nyamira.");
    body("Data Protection Officer: contactable through the Data Protection Portal shown in the QR code below.");

    heading("2. Personal data we collect");
    copy.dataCategories.forEach((c) => body(`•  ${c}`, 3));

    heading("3. Sensitive personal data (s.2 and s.44)");
    body("Collected only where genuinely necessary and consented to separately — never bundled with the general consent:");
    copy.sensitive.forEach((c) => body(`•  ${c}`, 3));

    heading("4. Purposes you are consenting to");
    purposeList.forEach((p) => body(`•  ${p}`, 3));

    heading("5. Legal basis and retention");
    body("Legal basis: your consent, given under section 32 of the Data Protection Act, 2019.");
    copy.retention.forEach((c) => body(`•  ${c}`, 3));

    heading("6. Your rights");
    copy.rights.forEach((c) => body(`•  ${c}`, 3));

    heading("7. Withdrawing consent");
    body("Scan the QR code or visit the Data Protection Portal to withdraw all or any single purpose of this consent. No account is required.");

    try {
      const qr = await QRCode.toDataURL(portalUrl, { margin: 0, width: 240 });
      if (y + 34 > pageH - 14) { doc.addPage(); y = 18; }
      doc.addImage(qr, "PNG", left, y + 2, 26, 26);
      doc.setFontSize(7.5);
      doc.text(portalUrl, left + 30, y + 12);
      doc.text("Scan to manage or withdraw your consent", left + 30, y + 17);
    } catch {
      /* QR is optional */
    }

    doc.addPage();
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.text("THE NYAMIRA NATIONAL POLYTECHNIC", pageW / 2, 16, { align: "center" });
  doc.setFontSize(10);
  doc.text(opts.title || `${copy.title} — SIGNING SHEET`, pageW / 2, 22, {
    align: "center",
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(`Department: ${opts.department || "…………………………"}`, left, 31);
  if (!isTrainer) doc.text(`Course: ${opts.course || "…………………………"}`, left, 36);
  doc.text(`Date: ${opts.date || new Date().toISOString().slice(0, 10)}`, pageW - 60, 31);

  const purposeText = purposeList.join("; ");
  const intro = doc.splitTextToSize(
    `By signing below I confirm that I have read the ${isTrainer ? "trainer / staff" : "trainee"} consent summary and explanation attached to this sheet and consent, under the Data Protection Act 2019 (Kenya), to The Nyamira National Polytechnic processing my personal data for: ${purposeText}. I understand I may withdraw consent at any time through the Data Protection Portal without affecting the lawfulness of prior processing.`,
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
        isTrainer ? opts.department || "" : r.course || opts.course || "",
        "",
        "",
        "",
      ])
    : Array.from({ length: opts.blankRows ?? 25 }, (_, i) => [String(i + 1), "", "", "", "", "", ""]);

  autoTable(doc, {
    startY: 80,
    head: [[
      "#", "Full name", copy.idLabel, isTrainer ? "Department" : "Course",
      "Consent (Y/N)", "Signature", "Date",
    ]],
    body: filled,
    styles: { fontSize: 8, cellPadding: 2.2, minCellHeight: 8 },
    headStyles: { fillColor: [23, 58, 94], textColor: 255 },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 40 },
      2: { cellWidth: 28 },
      3: { cellWidth: 38 },
      4: { cellWidth: 18 },
      6: { cellWidth: 20 },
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
  a.download = `${opts.includeSummary ? "consent-pack" : "consent-signing-sheet"}-${(opts.cohort || "trainee")}-${(opts.department || "all").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};