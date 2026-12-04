// All dates are plain "YYYY-MM-DD" strings in the user's local time zone.
// Never use toISOString() for these: it converts to UTC and can shift the day.

const pad = (n: number) => String(n).padStart(2, "0");

export function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayStr(): string {
  return toDateStr(new Date());
}

export function nowTimeStr(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Parse "YYYY-MM-DD" as a local date (midnight). */
export function parseDate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(s: string, days: number): string {
  const d = parseDate(s);
  d.setDate(d.getDate() + days);
  return toDateStr(d);
}

/** Whole days from a to b (b - a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((parseDate(b).getTime() - parseDate(a).getTime()) / 86_400_000);
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** "04 Dec 2026" */
export function formatDate(s: string | null | undefined): string {
  if (!s) return "";
  const d = parseDate(s);
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** "04 Dec" */
export function formatShortDate(s: string): string {
  const d = parseDate(s);
  return `${pad(d.getDate())} ${MONTHS[d.getMonth()]}`;
}

export function weekday(s: string): string {
  return WEEKDAYS[parseDate(s).getDay()];
}

/** "14:05" -> "2:05 PM" */
export function formatTime(t: string | null | undefined): string {
  if (!t) return "";
  const [hh, mm] = t.split(":").map(Number);
  const suffix = hh >= 12 ? "PM" : "AM";
  const h12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${h12}:${pad(mm)} ${suffix}`;
}

/** "in 3 days", "today", "2 days ago" */
export function relativeDays(target: string, today: string): string {
  const n = daysBetween(today, target);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

/** Monday of the week containing s. */
export function startOfWeek(s: string): string {
  const d = parseDate(s);
  const diff = (d.getDay() + 6) % 7; // Mon=0
  d.setDate(d.getDate() - diff);
  return toDateStr(d);
}

export function startOfMonth(s: string): string {
  return s.slice(0, 8) + "01";
}
