import * as XLSX from "xlsx";
import type { Cohort } from "@/lib/consentPackContent";

export interface RosterRow {
  full_name: string;
  id_number: string;
  course: string;
  department: string;
  consented: boolean;
  consent_date: string; // yyyy-mm-dd
  consent_method: string;
  error?: string;
}

const HEADER_MAP: Record<string, keyof RosterRow> = {
  "full name": "full_name",
  name: "full_name",
  "trainee name": "full_name",
  "student name": "full_name",
  "admission number": "id_number",
  "admission no": "id_number",
  "adm no": "id_number",
  "adm number": "id_number",
  "registration number": "id_number",
  "reg no": "id_number",
  "id number": "id_number",
  "pf no": "id_number",
  "pf number": "id_number",
  "pf/no": "id_number",
  "personal file no": "id_number",
  "personal file number": "id_number",
  "staff no": "id_number",
  "staff number": "id_number",
  "payroll no": "id_number",
  "payroll number": "id_number",
  course: "course",
  programme: "course",
  program: "course",
  "course name": "course",
  department: "department",
  dept: "department",
  consent: "consented",
  consented: "consented",
  "consent (yes/no)": "consented",
  "consent date": "consent_date",
  "date of consent": "consent_date",
  "consent method": "consent_method",
  method: "consent_method",
};

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");

const truthy = (v: unknown) => {
  const s = norm(v);
  return ["yes", "y", "true", "1", "consented", "signed", "✓", "x"].includes(s);
};

const toIsoDate = (v: unknown, fallback: string): string => {
  if (v === null || v === undefined || v === "") return fallback;
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  if (typeof v === "number") {
    // Excel serial date
    const d = new Date(Date.UTC(1899, 11, 30) + v * 86400000);
    return isNaN(d.getTime()) ? fallback : d.toISOString().slice(0, 10);
  }
  const d = new Date(String(v));
  return isNaN(d.getTime()) ? fallback : d.toISOString().slice(0, 10);
};

const methodFrom = (v: unknown, fallback: string) => {
  const s = norm(v);
  if (!s) return fallback;
  if (s.includes("register")) return "signed_register";
  if (s.includes("online")) return "online_form";
  if (s.includes("scan")) return "scanned_form";
  if (s.includes("digital") || s.includes("signature")) return "digital_signature";
  return fallback;
};

export interface RosterDefaults {
  department: string;
  course: string;
  consent_date: string;
  consent_method: string;
  cohort?: Cohort;
}

const rowsFromMatrix = (matrix: unknown[][], defaults: RosterDefaults): RosterRow[] => {
  if (matrix.length === 0) return [];
  const headerIdx = matrix.findIndex((r) =>
    r.some((c) => HEADER_MAP[norm(c)] !== undefined),
  );
  const hasHeader = headerIdx >= 0;
  const header = hasHeader ? matrix[headerIdx].map((c) => HEADER_MAP[norm(c)]) : [];
  const body = hasHeader ? matrix.slice(headerIdx + 1) : matrix;

  return body
    .filter((r) => r.some((c) => String(c ?? "").trim() !== ""))
    .map((r) => {
      const raw: Record<string, unknown> = {};
      if (hasHeader) {
        header.forEach((key, i) => {
          if (key) raw[key] = r[i];
        });
      } else {
        // positional fallback: name, admission no, course
        raw.full_name = r[0];
        raw.id_number = r[1];
        raw.course = r[2];
      }
      return {
        full_name: String(raw.full_name ?? "").trim(),
        id_number: String(raw.id_number ?? "").trim(),
        course: String(raw.course ?? "").trim() || defaults.course,
        department: String(raw.department ?? "").trim() || defaults.department,
        consented: raw.consented === undefined ? false : truthy(raw.consented),
        consent_date: toIsoDate(raw.consent_date, defaults.consent_date),
        consent_method: methodFrom(raw.consent_method, defaults.consent_method),
      };
    });
};

/** Parse a pasted block (CSV / TSV / Excel clipboard) into roster rows. */
export const parsePastedRoster = (text: string, defaults: RosterDefaults): RosterRow[] => {
  const delimiter = text.includes("\t") ? "\t" : ",";
  const matrix = text
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "")
    .map((line) => line.split(delimiter).map((c) => c.trim().replace(/^"|"$/g, "")));
  return rowsFromMatrix(matrix, defaults);
};

/** Parse an uploaded .csv / .xlsx / .xls roster file. */
export const parseRosterFile = async (
  file: File,
  defaults: RosterDefaults,
): Promise<RosterRow[]> => {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const sheet = wb.Sheets[wb.SheetNames[0]];
  if (!sheet) return [];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: true, defval: "" });
  return rowsFromMatrix(matrix, defaults);
};

export const validateRoster = (rows: RosterRow[], cohort: Cohort = "trainee"): RosterRow[] => {
  const idLabel = cohort === "trainer" ? "PF number" : "Admission number";
  const seen = new Set<string>();
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  return rows.map((r) => {
    let error: string | undefined;
    if (!r.full_name || r.full_name.length < 2) error = "Full name is required";
    else if (!r.id_number) error = `${idLabel} is required`;
    else if (seen.has(r.id_number.toLowerCase())) error = `Duplicate ${idLabel.toLowerCase()} in this file`;
    else if (isNaN(new Date(r.consent_date).getTime())) error = "Invalid consent date";
    else if (new Date(r.consent_date) > today) error = "Consent date cannot be in the future";
    if (r.id_number) seen.add(r.id_number.toLowerCase());
    return { ...r, error };
  });
};

const csvHeaders = (cohort: Cohort = "trainee") => [
  "Full name",
  cohort === "trainer" ? "PF number" : "Admission number",
  "Course",
  "Department",
  "Consent (Yes/No)",
  "Consent date",
  "Consent method",
];

const csvEscape = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const downloadCsv = (filename: string, headers: string[], rows: string[][]) => {
  const csv = [headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const downloadRosterTemplate = (cohort: Cohort = "trainee") => {
  const sample = cohort === "trainer"
    ? ["John Otieno", "PF/2019/0345", "", "Computing & Informatics", "Yes", new Date().toISOString().slice(0, 10), "Signed Register"]
    : ["Jane Wanjiku", "NNP/2024/0001", "Diploma in Information Communication Technology", "Computing & Informatics", "Yes", new Date().toISOString().slice(0, 10), "Signed Register"];
  downloadCsv(`${cohort}-roster-template.csv`, csvHeaders(cohort), [sample]);
};

export const downloadRosterErrors = (rows: RosterRow[], cohort: Cohort = "trainee") => {
  downloadCsv(
    "roster-import-errors.csv",
    [...csvHeaders(cohort), "Error"],
    rows.map((r) => [
      r.full_name,
      r.id_number,
      r.course,
      r.department,
      r.consented ? "Yes" : "No",
      r.consent_date,
      r.consent_method,
      r.error || "",
    ]),
  );
};