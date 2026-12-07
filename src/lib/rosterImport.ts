import * as XLSX from "xlsx";
import type { Cohort } from "@/lib/consentPackContent";
import { DEPARTMENTS } from "@/lib/departments";
import { supabase } from "@/integrations/supabase/client";
import { brandedCsvPreamble } from "@/lib/pdfBranding";
import { isUnder18Flag } from "@/lib/minorConsent";

export interface RosterRow {
  full_name: string;
  id_number: string;
  course: string;
  department: string;
  consented: boolean;
  consent_date: string; // yyyy-mm-dd
  consent_method: string;
  is_minor: boolean;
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
  "consent date": "consent_date",
  "date of consent": "consent_date",
  "consent method": "consent_method",
  method: "consent_method",
  "under 18": "is_minor",
  "under 18?": "is_minor",
  "under 18? (yes/no)": "is_minor",
  "is minor": "is_minor",
  minor: "is_minor",
};

const norm = (s: unknown) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");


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
        // A roster cannot establish consent. Only a returned signed register can.
        consented: false,
        consent_date: toIsoDate(raw.consent_date, defaults.consent_date),
        consent_method: methodFrom(raw.consent_method, defaults.consent_method),
        is_minor: isUnder18Flag(raw.is_minor),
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

export const idLabelFor = (cohort: Cohort) =>
  cohort === "trainer" ? "PF number" : cohort === "event" ? "ID / organisation" : "Admission number";

const NAME_RE = /^[A-Za-z][A-Za-z'`\-. ]{1,79}$/;
const ADMISSION_RE = /^[A-Za-z0-9][A-Za-z0-9/\-.]{2,29}$/;
const PF_RE = /^[A-Za-z0-9][A-Za-z0-9/\-.]{2,29}$/;

/**
 * Cohort-aware row validation. Trainees need an admission number and course,
 * trainers need a PF number and department, event participants need an
 * identifier or organisation. Pass `existingIds` to also flag people already
 * imported into the portal.
 */
export const validateRoster = (
  rows: RosterRow[],
  cohort: Cohort = "trainee",
  existingIds: Set<string> = new Set(),
): RosterRow[] => {
  const idLabel = idLabelFor(cohort);
  const seen = new Set<string>();
  const today = new Date();
  today.setHours(23, 59, 59, 999);
  const validDepartments = new Set<string>(DEPARTMENTS as readonly string[]);

  return rows.map((r) => {
    const id = r.id_number.trim();
    const key = id.toLowerCase();
    let error: string | undefined;

    if (!r.full_name.trim()) error = "Full name is required";
    else if (r.full_name.trim().length < 3) error = "Full name looks too short";
    else if (!NAME_RE.test(r.full_name.trim())) error = "Full name contains characters that are not allowed";
    else if (!id) error = `${idLabel} is required`;
    else if (cohort === "trainer" && !PF_RE.test(id)) error = "PF number format looks wrong (e.g. PF/2019/0345)";
    else if (cohort === "trainee" && !ADMISSION_RE.test(id)) error = "Admission number format looks wrong (e.g. NNP/2024/0001)";
    else if (cohort === "event" && id.length < 2) error = `${idLabel} is required`;
    else if (seen.has(key)) error = `Duplicate ${idLabel.toLowerCase()} in this file`;
    else if (existingIds.has(key)) error = "Already has a consent record in the portal";
    else if (cohort === "trainee" && !r.course.trim()) error = "Course is required for trainees";
    else if (cohort === "trainer" && !r.department.trim()) error = "Department is required for trainers";
    else if (r.department.trim() && !validDepartments.has(r.department.trim()))
      error = "Department is not one of the official departments";
    else if (isNaN(new Date(r.consent_date).getTime())) error = "Invalid consent date";
    else if (new Date(r.consent_date) > today) error = "Consent date cannot be in the future";

    if (id) seen.add(key);
    return { ...r, error };
  });
};

/** Look up which of these identifiers already exist as consent records. */
export const fetchExistingIdNumbers = async (ids: string[]): Promise<Set<string>> => {
  const clean = Array.from(new Set(ids.map((i) => i.trim()).filter(Boolean)));
  if (!clean.length) return new Set();
  const found = new Set<string>();
  for (let i = 0; i < clean.length; i += 200) {
    const { data } = await supabase
      .from("consent_records")
      .select("id_number")
      .in("id_number", clean.slice(i, i + 200));
    (data || []).forEach((r: { id_number: string | null }) => {
      if (r.id_number) found.add(r.id_number.trim().toLowerCase());
    });
  }
  return found;
};

const csvHeaders = (cohort: Cohort = "trainee") => [
  "Full name",
  idLabelFor(cohort),
  "Course",
  "Department",
  "Under 18? (Yes/No)",
   "Signed on returned register (Yes/No)",
  "Consent date",
  "Consent method",
];

const csvEscape = (v: string) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export const downloadCsv = (
  filename: string,
  headers: string[],
  rows: string[][],
  brandTitle?: string,
) => {
  const preamble = brandTitle ? brandedCsvPreamble(brandTitle) : [];
  const csv = [...preamble, headers, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
};

export const downloadRosterTemplate = (cohort: Cohort = "trainee") => {
  const sample = cohort === "trainer"
    ? ["John Otieno", "PF/2019/0345", "", "Computing & Informatics", "No", "No", new Date().toISOString().slice(0, 10), "Signed Register"]
    : ["Jane Wanjiku", "NNP/2024/0001", "Diploma in Information Communication Technology", "Computing & Informatics", "No", "No", new Date().toISOString().slice(0, 10), "Signed Register"];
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
      r.is_minor ? "Yes" : "No",
      r.consented ? "Yes" : "No",
      r.consent_date,
      r.consent_method,
      r.error || "",
    ]),
  );
};
/** Group rows by department (or course for event cohorts) for split exports. */
export const groupRosterRows = (
  rows: RosterRow[],
  by: "department" | "course",
): Record<string, RosterRow[]> =>
  rows.reduce<Record<string, RosterRow[]>>((acc, r) => {
    const key = (by === "course" ? r.course : r.department).trim() || "Unassigned";
    (acc[key] ||= []).push(r);
    return acc;
  }, {});

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() || "all";

/** Branded CSV of the signing list, optionally one file per department / course. */
export const downloadSigningListCsv = (
  rows: RosterRow[],
  cohort: Cohort,
  opts: { splitBy?: "department" | "course" | "none"; label?: string } = {},
) => {
  const headers = csvHeaders(cohort);
  const toRow = (r: RosterRow) => [
    r.full_name,
    r.id_number,
    r.course,
    r.department,
    r.is_minor ? "Yes" : "No",
    r.consented ? "Yes" : "No",
    r.consent_date,
    r.consent_method,
  ];
  const scope = opts.label || "consent signing list";

  if (!opts.splitBy || opts.splitBy === "none") {
    downloadCsv(`signing-list-${cohort}-${slug(scope)}.csv`, headers, rows.map(toRow), `Consent signing list — ${scope}`);
    return 1;
  }
  const groups = groupRosterRows(rows, opts.splitBy);
  Object.entries(groups).forEach(([name, groupRows]) => {
    downloadCsv(
      `signing-list-${cohort}-${slug(name)}.csv`,
      headers,
      groupRows.map(toRow),
      `Consent signing list — ${name}`,
    );
  });
  return Object.keys(groups).length;
};
