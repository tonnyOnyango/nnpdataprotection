import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import QRCode from "qrcode";
import { COHORT_COPY, type Cohort } from "@/lib/consentPackContent";
import { DEPARTMENTS } from "@/lib/departments";
import {
  DPO_FOOTER, PORTAL_URL, drawBrandedFooters, drawBrandedHeader, loadBrandAssets,
} from "@/lib/pdfBranding";

export interface SheetRow {
  full_name: string;
  id_number: string;
  course?: string;
  department?: string;
  is_minor?: boolean;
}

export interface AttendanceSheetOptions {
  department?: string;
  course?: string;
  title?: string;
  date?: string;
  purposes?: string[];
  /** Pre-filled people; when empty a blank sheet with ruled rows is produced. */
  rows?: SheetRow[];
  blankRows?: number;
  portalUrl?: string;
  /** Public verification link encoded in the QR (falls back to the portal). */
  verifyUrl?: string;
  /** Batch or event id — turned into the public /verify/<code> QR link. */
  verifyCode?: string;
  cohort?: Cohort;
  /** Prepend the consent summary / explanation page (full consent pack). */
  includeSummary?: boolean;
  /** Emit one sheet (page break + fresh header) per department or course. */
  splitBy?: "department" | "course" | "none";
  /** Training / event context, used for event signing sheets. */
  event?: { name: string; event_date: string; location?: string | null; organizer?: string | null };
  /** Batch reference (CB-YYYY-NNNN) printed on every page so scans can be matched back. */
  reference?: string;
  dpoContact?: { name?: string; email?: string; phone?: string; office?: string };
}

const A4_LANDSCAPE = { unit: "mm", format: "a4", orientation: "landscape" } as const;

const groupRows = (rows: SheetRow[], by: "department" | "course", fallback: string) =>
  rows.reduce<Record<string, SheetRow[]>>((acc, r) => {
    const key = ((by === "course" ? r.course : r.department) || fallback || "Unassigned").trim() || "Unassigned";
    (acc[key] ||= []).push(r);
    return acc;
  }, {});

export const defaultPurposeLabels = ["Photos & videos"];

/**
 * Consent attendance / signing sheet (A4 landscape, branded).
 *
 * Printed, signed at the class or event, then scanned back in as the evidence
 * attached to a bulk consent import (record of consent, Kenya DPA 2019).
 */
export const generateAttendanceSheetPdf = async (
  opts: AttendanceSheetOptions,
): Promise<Blob> => {
  const portalUrl = opts.portalUrl || PORTAL_URL;
  const qrTarget = opts.verifyUrl || (opts.verifyCode ? `${portalUrl}/verify/${opts.verifyCode}` : portalUrl);
  const cohort: Cohort = opts.cohort || "trainee";
  const copy = COHORT_COPY[cohort];
  const isTrainer = cohort === "trainer";
  const isEvent = cohort === "event";
  const brand = await loadBrandAssets();
  const doc = new jsPDF(A4_LANDSCAPE);
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const left = 14;
  const purposeList = opts.purposes?.length ? opts.purposes : defaultPurposeLabels;
  const purposeKeys = purposeList.map((label, index) => ({ key: `P${index + 1}`, label }));
  const qr = await QRCode.toDataURL(qrTarget, { margin: 0, width: 320 }).catch(() => "");

  if (opts.includeSummary) {
    let y = drawBrandedHeader(
      doc,
      brand,
      opts.event?.name ? `${copy.title} — ${opts.event.name}` : copy.title,
      "Consent summary and explanation — Data Protection Act, 2019 (Kenya)",
    );

    const colW = (pageW - left * 2 - 8) / 2;
    let col = 0;
    let colY = y;
    const top = y;

    const place = (h: number) => {
      if (colY + h > pageH - 20) {
        if (col === 0) { col = 1; colY = top; } else { doc.addPage(); col = 0; colY = top; }
      }
      const x = left + col * (colW + 8);
      const cy = colY;
      colY += h;
      return { x, y: cy };
    };

    const body = (text: string, indent = 0) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const lines = doc.splitTextToSize(text, colW - indent);
      const { x, y: cy } = place(lines.length * 3.6 + 1.4);
      doc.text(lines, x + indent, cy);
    };
    const heading = (text: string, followingHeight = 10) => {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      if (colY + 6 + followingHeight > pageH - 20) {
        if (col === 0) { col = 1; colY = top; } else { doc.addPage(); col = 0; colY = top; }
      }
      const { x, y: cy } = place(6);
      doc.text(text, x, cy + 2.5);
    };

    body(copy.intro);
    if (opts.reference) body(`Batch reference: ${opts.reference}`);
    if (opts.event) {
      heading("Event");
      body(`${opts.event.name} — ${opts.event.event_date}${opts.event.location ? `, ${opts.event.location}` : ""}`);
      if (opts.event.organizer) body(`Organised by: ${opts.event.organizer}`);
    }

    heading("1. Who is responsible");
    body("Data controller: The Nyamira National Polytechnic, P.O Box 382-40500, Nyamira.");
    const dpoParts = [
      opts.dpoContact?.name,
      opts.dpoContact?.email,
      opts.dpoContact?.phone,
      opts.dpoContact?.office,
    ].filter(Boolean);
    body(`Data Protection Officer: ${dpoParts.length ? dpoParts.join(" • ") : "contactable through the Data Protection Portal shown in the QR code."}`);

    heading("2. Personal data we collect");
    copy.dataCategories.forEach((c) => body(`•  ${c}`, 3));

    heading("3. Sensitive personal data (s.2 and s.44)");
    body("Collected only where necessary and consented to separately — never bundled with the general consent:");
    copy.sensitive.forEach((c) => body(`•  ${c}`, 3));

    heading("4. Essential processing — no consent required", 20);
    body("The following processing is necessary and continues whether or not you tick any box below:");
    copy.essential.forEach((c) => body(`•  ${c}`, 3));

    heading("5. Optional purposes — your choice", 20);
    body("Tick a box on the signing sheet only if you agree. A blank box means no. Declining has no effect on your studies, employment or access to services.");
    purposeKeys.forEach((p) => body(`${p.key}  [ ]  ${p.label}`, 3));

    heading("6. Legal basis and retention", 25);
    body("Optional purposes: your consent under section 32 of the Data Protection Act, 2019. Essential processing: the lawful basis stated in section 4 (section 30 of the Act).");
    copy.retention.forEach((c) => body(`•  ${c}`, 3));

    heading("7. Your rights");
    copy.rights.forEach((c) => body(`•  ${c}`, 3));

    heading("8. Departments covered");
    body(DEPARTMENTS.join(" • "));

    heading("9. Withdrawing optional consent");
    body("Scan the QR code or visit the Data Protection Portal to withdraw any optional purpose. You do not have to give a reason.");

    if (qr) {
      const { x, y: cy } = place(30);
      try { doc.addImage(qr, "PNG", x, cy, 24, 24); } catch { /* noop */ }
      doc.setFontSize(7);
      doc.text(qrTarget, x + 27, cy + 10, { maxWidth: colW - 28 });
      doc.text("Scan to verify this consent pack or withdraw consent", x + 27, cy + 15, { maxWidth: colW - 28 });
    }

    doc.addPage();
  }

  const allRows = opts.rows || [];
  const groups: [string, SheetRow[]][] =
    opts.splitBy && opts.splitBy !== "none" && allRows.length
      ? Object.entries(groupRows(allRows, opts.splitBy, opts.splitBy === "course" ? (opts.course || "") : opts.department))
      : [[opts.splitBy === "course" ? (opts.course || opts.department) : opts.department, allRows]];

  groups.forEach(([groupName, groupRowsList], gi) => {
    if (gi > 0) doc.addPage();

    const heading = opts.title
      || (isEvent && opts.event ? `${opts.event.name} — CONSENT SIGNING SHEET` : `${copy.title} — SIGNING SHEET`);
    let y = drawBrandedHeader(doc, brand, heading, opts.event ? `${opts.event.event_date}${opts.event.location ? ` • ${opts.event.location}` : ""}` : undefined);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const scopeLabel = opts.splitBy === "course" ? "Course" : "Department";
    doc.text(`${scopeLabel}: ${groupName || "…………………………"}`, left, y + 2);
    if (!isTrainer && opts.splitBy !== "course") {
      doc.text(`Course: ${opts.course || "…………………………"}`, left + 110, y + 2);
    }
    doc.text(`Date: ${opts.date || new Date().toISOString().slice(0, 10)}`, pageW - left - 55, y + 2);
    y += 7;
    if (opts.reference) {
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.text(`Batch reference: ${opts.reference}`, left, y);
      doc.setFont("helvetica", "normal");
      y += 5;
    }

    const introWidth = pageW - left * 2 - 36;
    const who = isTrainer ? "trainer / staff" : isEvent ? "participant" : "trainee";
    const intro = doc.splitTextToSize(
      `By signing below I confirm that I have read the ${who} privacy notice, including the essential processing that does not need my consent. I consent only to the optional purposes I tick in my row; a blank box means no. Declining has no effect on my ${isTrainer ? "employment" : isEvent ? "attendance" : "studies"}. I may withdraw any optional purpose at any time.`,
      introWidth,
    );
    doc.setFontSize(8);
    doc.text(intro, left, y);

    if (qr) {
      try { doc.addImage(qr, "PNG", pageW - left - 26, y - 4, 26, 26); } catch { /* noop */ }
      doc.setFontSize(6.5);
      doc.text("Scan to verify / withdraw", pageW - left - 26, y + 25);
    }

    const introEnd = y + Math.max(intro.length * 3.6, 26) + 1;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    const minorNote = groupRowsList.some((row) => row.is_minor) ? "U18: guardian annex required.   " : "";
    const keyText = `${minorNote}${purposeKeys.map((p) => `${p.key}: ${p.label}`).join("   •   ")}`;
    const keyLines = doc.splitTextToSize(keyText, pageW - left * 2);
    doc.text(keyLines, left, introEnd);
    doc.setFont("helvetica", "normal");
    const tableStart = introEnd + keyLines.length * 3.2 + 3;
    const purposeCells = purposeKeys.map(() => "");
    const filled = groupRowsList.length
      ? groupRowsList.map((r, i) => [
          String(i + 1),
          r.full_name,
          r.id_number,
          r.is_minor ? "YES" : "",
          isTrainer ? (r.department || opts.department || "") : (r.course || opts.course || ""),
          ...purposeCells,
          "",
          "",
        ])
      : Array.from({ length: opts.blankRows ?? 18 }, (_, i) => [String(i + 1), "", "", "", "", ...purposeCells, "", ""]);

    const availableWidth = pageW - left * 2;
    const fixedWidth = 10 + 55 + 34 + 15 + 42 + 43 + 24;
    const purposeWidth = (availableWidth - fixedWidth) / Math.max(1, purposeKeys.length);
    const purposeColumnStyles = Object.fromEntries(
      purposeKeys.map((_, i) => [5 + i, { cellWidth: purposeWidth, halign: "center" as const }]),
    );
    const signatureIndex = 5 + purposeKeys.length;
    const dateIndex = signatureIndex + 1;

    autoTable(doc, {
      startY: tableStart,
      head: [[
        "#", "Full name", copy.idLabel, "Under 18?", isTrainer ? "Department" : isEvent ? "Organisation / role" : "Course",
        ...purposeKeys.map((p) => p.key), "Signature", "Date",
      ]],
      body: filled,
      theme: "grid",
      styles: { fontSize: 8, cellPadding: 2.2, minCellHeight: 10, lineColor: [120, 130, 140], lineWidth: 0.25 },
      headStyles: { fillColor: [23, 58, 94], textColor: 255, fontSize: 8.5 },
      alternateRowStyles: { fillColor: [246, 249, 252] },
      columnStyles: {
        0: { cellWidth: 10 },
        1: { cellWidth: 55 },
        2: { cellWidth: 34 },
        3: { cellWidth: 15, halign: "center" },
        4: { cellWidth: 42 },
        ...purposeColumnStyles,
        [signatureIndex]: { cellWidth: 43 },
        [dateIndex]: { cellWidth: 24 },
      },
       margin: { top: 72, left, right: left, bottom: 30 },
      rowPageBreak: "avoid",
      didDrawCell: (data) => {
        if (data.section !== "body" || data.column.index < 5 || data.column.index >= signatureIndex) return;
        const box = 3.5;
        doc.setDrawColor(40);
        doc.setLineWidth(0.3);
        doc.rect(data.cell.x + (data.cell.width - box) / 2, data.cell.y + (data.cell.height - box) / 2, box, box);
      },
      didDrawPage: (data) => {
        if (data.pageNumber > 1) {
           drawBrandedHeader(doc, brand, heading);
          doc.setFont("helvetica", "bold");
          doc.setFontSize(7);
           doc.text(`Continued${opts.reference ? ` · ${opts.reference}` : ""}${groupName ? ` · ${groupName}` : ""}`, left, 53);
           doc.text(doc.splitTextToSize(keyText, pageW - left * 2), left, 64);
        }
      },
    });

    const endY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    if (endY < pageH - 27) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.text("Register certification", left, endY);
      doc.setFont("helvetica", "normal");
      doc.text("Trainer / Officer name: ……………………………………", left, endY + 5);
      doc.text("Signature: ……………………………", pageW / 2, endY + 5);
      doc.text("Date: ………………………", pageW - left - 50, endY + 5);
    }

    const minors = groupRowsList
      .map((row, index) => ({ row, index }))
      .filter(({ row }) => row.is_minor);
    if (minors.length > 0) {
      doc.addPage();
      const annexTitle = "PARENT / LEGAL GUARDIAN SIGNATURE ANNEX — UNDER 18";
      drawBrandedHeader(doc, brand, annexTitle, groupName ? `${scopeLabel}: ${groupName}` : undefined);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      const declaration = doc.splitTextToSize(
        `Batch reference: ${opts.reference || "—"}. For each trainee listed, I confirm that I am their parent or legal guardian, have received the privacy notice printed with this register, and consent on their behalf only to the optional purposes ticked in their row. Declining optional purposes does not affect the trainee's studies or access to services.`,
        pageW - left * 2,
      );
      doc.text(declaration, left, 54);
      autoTable(doc, {
        startY: 62,
        head: [["Register row", "Trainee name", "Guardian full name", "Relationship", "Guardian signature", "Date"]],
        body: minors.map(({ row, index }) => [String(index + 1), row.full_name, "", "", "", ""]),
        theme: "grid",
        styles: { fontSize: 8, cellPadding: 2, minCellHeight: 24, lineColor: [120, 130, 140], lineWidth: 0.25 },
        headStyles: { fillColor: [23, 58, 94], textColor: 255, fontSize: 8 },
        columnStyles: {
          0: { cellWidth: 18, halign: "center" },
          1: { cellWidth: 48 },
          2: { cellWidth: 50 },
          3: { cellWidth: 38 },
          4: { cellWidth: 87 },
          5: { cellWidth: 28 },
        },
        margin: { top: 72, left, right: left, bottom: 28 },
        rowPageBreak: "avoid",
        didDrawPage: (data) => {
          if (data.pageNumber > 1) {
            drawBrandedHeader(doc, brand, annexTitle, groupName ? `${scopeLabel}: ${groupName}` : undefined);
            doc.setFont("helvetica", "bold");
            doc.setFontSize(7);
            doc.text("Continued guardian signatures", left, 53);
          }
        },
      });
    }
  });

  drawBrandedFooters(
    doc,
    `${DPO_FOOTER}${opts.reference ? `  •  Batch ${opts.reference}` : ""}  •  Signed evidence is retained privately in the portal.`,
  );
  return doc.output("blob");
};

export const downloadAttendanceSheetPdf = async (opts: AttendanceSheetOptions) => {
  const blob = await generateAttendanceSheetPdf(opts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${opts.includeSummary ? "consent-pack" : "consent-signing-sheet"}-${opts.cohort || "trainee"}-${(opts.department || "all").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};

/** Object URL for previewing the generated PDF in an iframe before download. */
export const previewAttendanceSheetPdf = async (opts: AttendanceSheetOptions) => {
  const blob = await generateAttendanceSheetPdf(opts);
  return URL.createObjectURL(blob);
};
