import type jsPDF from "jspdf";
import coatOfArms from "@/assets/kenya-coat-of-arms.jpg";
import polyLogoAsset from "@/assets/nyamira-polytechnic-official.png.asset.json";

export const INSTITUTION = "The Nyamira National Polytechnic";
export const MOTTO = "Home of Innovation";
export const POSTAL = "P.O BOX 382-40500, NYAMIRA";
export const CONTACT_LINE =
  "Web: www.nyamirapoly.ac.ke  |  Email: info@nyamirapoly.ac.ke  |  Tel: 0794519220";
export const DPO_FOOTER =
  "Data Protection Office, The Nyamira National Polytechnic  •  Kenya Data Protection Act, 2019";
export const PORTAL_URL = "https://nnpdataprotection.lovable.app";

export const loadAsDataUrl = (src: string): Promise<string> =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d")?.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/png"));
      } catch {
        resolve("");
      }
    };
    img.onerror = () => resolve("");
    img.src = src;
  });

export interface BrandAssets {
  coat: string;
  logo: string;
}

let cached: BrandAssets | null = null;

export const loadBrandAssets = async (): Promise<BrandAssets> => {
  if (cached) return cached;
  const [coat, logo] = await Promise.all([loadAsDataUrl(coatOfArms), loadAsDataUrl(polyLogoAsset.url)]);
  cached = { coat, logo };
  return cached;
};

/**
 * Shared branded letterhead used by every generated PDF (consent forms,
 * consent packs, signing sheets and admin exports).
 * Returns the Y coordinate where document content may start.
 */
export const drawBrandedHeader = (
  doc: jsPDF,
  brand: BrandAssets,
  title: string,
  subtitle?: string,
): number => {
  const pageW = doc.internal.pageSize.getWidth();
  const logoSize = 26;
  try { if (brand.coat) doc.addImage(brand.coat, "JPEG", 14, 8, logoSize, logoSize); } catch { /* noop */ }
  try { if (brand.logo) doc.addImage(brand.logo, "PNG", pageW - 14 - logoSize, 6, logoSize, logoSize, undefined, "FAST"); } catch { /* noop */ }

  doc.setTextColor(0);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.text("MINISTRY OF EDUCATION", pageW / 2, 12, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(
    "STATE DEPARTMENT FOR TECHNICAL VOCATIONAL EDUCATION & TRAINING",
    pageW / 2, 15.5, { align: "center" },
  );
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(INSTITUTION, pageW / 2, 21, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.text(POSTAL, pageW / 2, 25, { align: "center" });
  doc.setFont("helvetica", "italic");
  doc.text(MOTTO, pageW / 2, 28, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text(CONTACT_LINE, pageW / 2, 31, { align: "center" });

  doc.setDrawColor(23, 58, 94);
  doc.setLineWidth(0.6);
  doc.line(14, 34, pageW - 14, 34);
  doc.setLineWidth(0.2);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  const titleLines = doc.splitTextToSize(title.toUpperCase(), pageW - 28);
  doc.text(titleLines, pageW / 2, 40, { align: "center" });
  let y = 40 + titleLines.length * 5;

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    const subLines = doc.splitTextToSize(subtitle, pageW - 28);
    doc.text(subLines, pageW / 2, y, { align: "center" });
    y += subLines.length * 4;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  return y + 3;
};

/** Branded footer with generation stamp and page numbers, drawn on every page. */
export const drawBrandedFooters = (doc: jsPDF, note?: string) => {
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const total = doc.getNumberOfPages();
  const stamp = new Date().toLocaleString("en-GB");
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    doc.setDrawColor(180);
    doc.line(14, pageH - 16, pageW - 14, pageH - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.2);
    doc.setTextColor(110);
    const noteLines = doc.splitTextToSize(note || DPO_FOOTER, pageW - 28);
    doc.text(noteLines.slice(0, 1), 14, pageH - 12);
    doc.text(`Generated ${stamp}`, 14, pageH - 7);
    doc.text(`Page ${i} of ${total}`, pageW - 14, pageH - 7, { align: "right" });
    doc.setTextColor(0);
  }
};

/** Branded preamble rows prepended to every CSV / Excel export. */
export const brandedCsvPreamble = (title: string): string[][] => [
  [INSTITUTION],
  ["Data Protection Office — Kenya Data Protection Act, 2019"],
  [title],
  [`Generated: ${new Date().toLocaleString("en-GB")}`],
  [],
];
