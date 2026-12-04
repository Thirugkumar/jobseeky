import * as XLSX from "xlsx";
import type { Application, ApplicationInput, DailyLog, Interview, InterviewInput } from "./types";
import { emptyApplication, emptyInterview } from "./types";
import { toDateStr } from "./dates";

// ---------------------------------------------------------------
// Value conversion helpers
// ---------------------------------------------------------------

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Excel serial / Date / text -> "YYYY-MM-DD" or null. */
function toDate(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    const p = XLSX.SSF.parse_date_code(v);
    return p ? `${p.y}-${pad(p.m)}-${pad(p.d)}` : null;
  }
  if (v instanceof Date) return toDateStr(v);
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); // 2026-12-04
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = s.match(/^(\d{1,2})[-\s/]([A-Za-z]{3})[A-Za-z]*[-\s/,]+(\d{4})$/); // 04-Dec-2026, 4 Dec 2026
  if (m && MONTHS[m[2].toLowerCase()]) return `${m[3]}-${pad(MONTHS[m[2].toLowerCase()])}-${pad(+m[1])}`;
  m = s.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/); // 04/12/2026 (day first, as used in Sri Lanka)
  if (m) return `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`;
  return null;
}

/** Excel time fraction / text -> "HH:MM" or null. */
function toTime(v: unknown): string | null {
  if (v === null || v === undefined || v === "") return null;
  if (typeof v === "number") {
    const frac = v % 1;
    const mins = Math.round(frac * 24 * 60);
    return `${pad(Math.floor(mins / 60) % 24)}:${pad(mins % 60)}`;
  }
  const m = String(v).trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?$/);
  if (!m) return null;
  let h = +m[1];
  if (m[3]) {
    const pm = m[3].toLowerCase() === "pm";
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  return `${pad(h)}:${m[2]}`;
}

function toText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number") return v;
  const s = toText(v);
  if (!s) return null;
  const n = Number(s.replace(/[^\d.]/g, ""));
  return Number.isFinite(n) && s.replace(/[^\d.]/g, "") !== "" ? n : null;
}

function toBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  const s = String(v ?? "").trim().toLowerCase();
  return ["yes", "y", "true", "1"].includes(s);
}

const norm = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

// ---------------------------------------------------------------
// Column definitions (used for both export and import)
// ---------------------------------------------------------------

type Kind = "date" | "time" | "text" | "number" | "bool";
type Col<T> = { header: string; field: keyof T & string; kind: Kind; aliases?: string[]; width?: number };

const APP_COLS: Col<Application>[] = [
  { header: "Applied Date", field: "applied_date", kind: "date", width: 13 },
  { header: "Applied Time", field: "applied_time", kind: "time", width: 11 },
  { header: "Company Name", field: "company", kind: "text", aliases: ["Company"], width: 24 },
  { header: "Job Position", field: "position", kind: "text", aliases: ["Position", "Job Title"], width: 26 },
  { header: "Job Type", field: "job_type", kind: "text", width: 20 },
  { header: "Job Link", field: "job_link", kind: "text", aliases: ["Link", "URL"], width: 32 },
  { header: "Source", field: "source", kind: "text", width: 16 },
  { header: "Status", field: "status", kind: "text", width: 18 },
  { header: "Location", field: "location", kind: "text", width: 16 },
  { header: "Work Mode", field: "work_mode", kind: "text", width: 11 },
  { header: "Experience Required", field: "experience_required", kind: "text", aliases: ["Experience"], width: 14 },
  { header: "Key Skills", field: "key_skills", kind: "text", aliases: ["Skills"], width: 28 },
  { header: "Industry", field: "industry", kind: "text", width: 16 },
  { header: "Company Size", field: "company_size", kind: "text", width: 12 },
  { header: "Job Description Notes", field: "jd_notes", kind: "text", aliases: ["JD Notes", "Job Description"], width: 36 },
  { header: "Contact Name", field: "contact_name", kind: "text", aliases: ["HR Name", "Recruiter"], width: 18 },
  { header: "Contact Email", field: "contact_email", kind: "text", aliases: ["HR Email", "Recruiter Email"], width: 24 },
  { header: "Contact Phone", field: "contact_phone", kind: "text", aliases: ["HR Phone", "Phone"], width: 14 },
  { header: "Applied With Email", field: "applied_email", kind: "text", aliases: ["Applied Email"], width: 24 },
  { header: "CV Version", field: "cv_version", kind: "text", aliases: ["CV"], width: 16 },
  { header: "Cover Letter", field: "cover_letter", kind: "bool", width: 11 },
  { header: "Salary", field: "salary", kind: "text", aliases: ["Advertised Salary"], width: 16 },
  { header: "Expected Salary", field: "expected_salary", kind: "number", width: 14 },
  { header: "Offered Salary", field: "offered_salary", kind: "number", width: 14 },
  { header: "Priority", field: "priority", kind: "number", width: 8 },
  { header: "Closing Date", field: "closing_date", kind: "date", aliases: ["Deadline"], width: 13 },
  { header: "Follow-up Date", field: "follow_up_date", kind: "date", aliases: ["Follow up Date", "Followup Date"], width: 13 },
  { header: "Remarks", field: "remarks", kind: "text", aliases: ["Notes", "Comments"], width: 36 },
];

const INTERVIEW_COLS: Col<Interview>[] = [
  { header: "Interview Date", field: "interview_date", kind: "date", aliases: ["Date"], width: 13 },
  { header: "Interview Time", field: "interview_time", kind: "time", aliases: ["Time"], width: 11 },
  { header: "Company Name", field: "company", kind: "text", aliases: ["Company"], width: 24 },
  { header: "Job Position", field: "position", kind: "text", aliases: ["Position"], width: 26 },
  { header: "Interview Round", field: "round", kind: "text", aliases: ["Round"], width: 18 },
  { header: "Mode", field: "mode", kind: "text", width: 10 },
  { header: "Interviewer", field: "interviewer", kind: "text", width: 18 },
  { header: "Result", field: "result", kind: "text", width: 14 },
  { header: "Questions / Notes", field: "notes", kind: "text", aliases: ["Notes", "Questions"], width: 48 },
];

// ---------------------------------------------------------------
// Export
// ---------------------------------------------------------------

function dateSerial(s: string): number {
  const [y, m, d] = s.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000 + 25569;
}

function cellFor(kind: Kind, v: unknown): XLSX.CellObject | null {
  if (v === null || v === undefined || v === "") return null;
  switch (kind) {
    case "date":
      return { t: "n", v: dateSerial(String(v)), z: "dd-mmm-yyyy" };
    case "time": {
      const [h, m] = String(v).split(":").map(Number);
      return { t: "n", v: (h * 60 + m) / 1440, z: "hh:mm AM/PM" };
    }
    case "number":
      return { t: "n", v: Number(v) };
    case "bool":
      return { t: "s", v: v ? "Yes" : "No" };
    default:
      return { t: "s", v: String(v) };
  }
}

function buildSheet<T>(cols: Col<T>[], rows: T[]): XLSX.WorkSheet {
  const ws: XLSX.WorkSheet = {};
  cols.forEach((c, ci) => {
    ws[XLSX.utils.encode_cell({ r: 0, c: ci })] = { t: "s", v: c.header };
  });
  rows.forEach((row, ri) => {
    cols.forEach((c, ci) => {
      const cell = cellFor(c.kind, row[c.field]);
      if (cell) ws[XLSX.utils.encode_cell({ r: ri + 1, c: ci })] = cell;
    });
  });
  ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: cols.length - 1 } });
  ws["!cols"] = cols.map((c) => ({ wch: c.width ?? 14 }));
  ws["!autofilter"] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: Math.max(rows.length, 1), c: cols.length - 1 } }) };
  return ws;
}

export function exportWorkbook(apps: Application[], interviews: Interview[], logs: DailyLog[], fileDate: string) {
  const wb = XLSX.utils.book_new();
  const sortedApps = [...apps].sort((a, b) => (b.applied_date ?? "").localeCompare(a.applied_date ?? ""));
  const sortedInterviews = [...interviews].sort((a, b) => (b.interview_date ?? "").localeCompare(a.interview_date ?? ""));
  XLSX.utils.book_append_sheet(wb, buildSheet(APP_COLS, sortedApps), "Job Applications");
  XLSX.utils.book_append_sheet(wb, buildSheet(INTERVIEW_COLS, sortedInterviews), "Interview Tracker");

  const logCols: Col<DailyLog>[] = [
    { header: "Date", field: "log_date", kind: "date", width: 13 },
    { header: "Follow-ups Done", field: "follow_ups_done", kind: "number", width: 15 },
    { header: "Remarks", field: "notes", kind: "text", width: 40 },
  ];
  const sortedLogs = [...logs].sort((a, b) => b.log_date.localeCompare(a.log_date));
  XLSX.utils.book_append_sheet(wb, buildSheet(logCols, sortedLogs), "Daily Progress");

  XLSX.writeFile(wb, `Job_Tracker_${fileDate}.xlsx`, { compression: true });
}

// ---------------------------------------------------------------
// Import
// ---------------------------------------------------------------

type Grid = unknown[][];

/** Find the header row (the first row that contains all `required` headers) and map columns to fields. */
function mapHeaders<T>(grid: Grid, cols: Col<T>[], required: string[]) {
  for (let r = 0; r < Math.min(grid.length, 20); r++) {
    const row = grid[r] ?? [];
    const names = row.map(norm);
    if (!required.every((req) => names.includes(norm(req)))) continue;
    const map = new Map<number, Col<T>>();
    row.forEach((h, ci) => {
      const n = norm(h);
      const col = cols.find((c) => norm(c.header) === n || c.aliases?.some((a) => norm(a) === n));
      if (col && ![...map.values()].includes(col)) map.set(ci, col);
    });
    return { headerRow: r, map };
  }
  return null;
}

function readValue(kind: Kind, v: unknown) {
  switch (kind) {
    case "date":
      return toDate(v);
    case "time":
      return toTime(v);
    case "number":
      return toNumber(v);
    case "bool":
      return toBool(v);
    default:
      return toText(v);
  }
}

function findSheet(wb: XLSX.WorkBook, names: string[]): XLSX.WorkSheet | null {
  const wanted = names.map(norm);
  const name = wb.SheetNames.find((n) => wanted.includes(norm(n)));
  return name ? wb.Sheets[name] : null;
}

export type ImportResult = {
  applications: ApplicationInput[];
  interviews: (InterviewInput & { _matchKey: string })[];
  dailyLogs: { log_date: string; follow_ups_done: number; notes: string | null }[];
  warnings: string[];
};

export async function parseWorkbook(file: File, today: string): Promise<ImportResult> {
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const result: ImportResult = { applications: [], interviews: [], dailyLogs: [], warnings: [] };

  // --- Applications ---
  const appSheet = findSheet(wb, ["Job Applications", "Applications"]) ?? wb.Sheets[wb.SheetNames[0]];
  const appGrid = XLSX.utils.sheet_to_json<unknown[]>(appSheet, { header: 1, raw: true, defval: null });
  const appHeaders = mapHeaders(appGrid, APP_COLS, ["Company Name"]) ?? mapHeaders(appGrid, APP_COLS, ["Company"]);
  if (!appHeaders) {
    result.warnings.push('Could not find a "Company Name" column in the applications sheet.');
  } else {
    for (const row of appGrid.slice(appHeaders.headerRow + 1)) {
      const app = emptyApplication(today, "");
      app.applied_date = null;
      app.applied_time = null;
      const rec = app as unknown as Record<string, unknown>;
      appHeaders.map.forEach((col, ci) => {
        const v = readValue(col.kind, row?.[ci]);
        if (v !== null) rec[col.field] = v;
      });
      if (!app.company) continue;
      app.position = app.position ?? "";
      // The old sheet mixed work mode into Location ("Remote", "Hybrid").
      if (app.location && ["remote", "hybrid", "onsite"].includes(app.location.toLowerCase()) && !app.work_mode) {
        app.work_mode = app.location[0].toUpperCase() + app.location.slice(1).toLowerCase();
        app.location = null;
      }
      if (app.priority !== null) app.priority = Math.min(5, Math.max(1, Math.round(app.priority)));
      result.applications.push(app);
    }
  }

  // --- Interviews ---
  const intSheet = findSheet(wb, ["Interview Tracker", "Interviews"]);
  if (intSheet) {
    const grid = XLSX.utils.sheet_to_json<unknown[]>(intSheet, { header: 1, raw: true, defval: null });
    const headers = mapHeaders(grid, INTERVIEW_COLS, ["Company Name"]);
    if (headers) {
      for (const row of grid.slice(headers.headerRow + 1)) {
        const iv = emptyInterview(today);
        iv.interview_date = null;
        iv.round = null;
        iv.mode = null;
        const rec = iv as unknown as Record<string, unknown>;
        headers.map.forEach((col, ci) => {
          const v = readValue(col.kind, row?.[ci]);
          if (v !== null) rec[col.field] = v;
        });
        if (!iv.company) continue;
        result.interviews.push({ ...iv, _matchKey: norm(iv.company) });
      }
    }
  }

  // --- Daily progress (only follow-ups and remarks; applied counts come from applications) ---
  const dailySheet = findSheet(wb, ["Daily Progress"]);
  if (dailySheet) {
    const grid = XLSX.utils.sheet_to_json<unknown[]>(dailySheet, { header: 1, raw: true, defval: null });
    const headerRow = grid.findIndex((r) => (r ?? []).map(norm).includes("date"));
    if (headerRow >= 0) {
      const names = grid[headerRow].map(norm);
      const dateCol = names.indexOf("date");
      const fuCol = names.indexOf("followupsdone");
      const notesCol = names.findIndex((n) => n === "remarks" || n === "notes");
      for (const row of grid.slice(headerRow + 1)) {
        const d = toDate(row?.[dateCol]);
        if (!d) continue;
        const fu = fuCol >= 0 ? toNumber(row?.[fuCol]) ?? 0 : 0;
        const notes = notesCol >= 0 ? toText(row?.[notesCol]) : null;
        if (fu === 0 && !notes) continue;
        result.dailyLogs.push({ log_date: d, follow_ups_done: Math.round(fu), notes });
      }
    }
  }

  return result;
}

/** Key used to skip rows that already exist: company + position + applied date. */
export function appKey(a: { company: string; position: string; applied_date: string | null }): string {
  return `${norm(a.company)}|${norm(a.position)}|${a.applied_date ?? ""}`;
}

export { norm as normalizeText };
