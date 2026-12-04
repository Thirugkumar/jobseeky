import {
  CLOSED_STATUSES,
  INTERVIEW_STATUSES,
  OFFER_STATUSES,
  RESPONDED_STATUSES,
  STATUSES,
  type Application,
  type DailyLog,
  type Interview,
  type Settings,
} from "./types";
import { addDays, daysBetween, startOfMonth, startOfWeek } from "./dates";

/** An application counts as submitted once it has an applied date and isn't just "Interested". */
export function isSubmitted(a: Application): boolean {
  return Boolean(a.applied_date) && a.status !== "Interested";
}

export function countByDate(apps: Application[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const a of apps) {
    if (!isSubmitted(a)) continue;
    m.set(a.applied_date!, (m.get(a.applied_date!) ?? 0) + 1);
  }
  return m;
}

export type DayRow = {
  date: string;
  applied: number;
  target: number;
  followUps: number;
  notes: string;
};

/** Last `days` days, newest first. */
export function dailyRows(
  apps: Application[],
  logs: DailyLog[],
  settings: Settings,
  today: string,
  days: number,
): DayRow[] {
  const counts = countByDate(apps);
  const logByDate = new Map(logs.map((l) => [l.log_date, l]));
  const rows: DayRow[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(today, -i);
    const log = logByDate.get(date);
    rows.push({
      date,
      applied: counts.get(date) ?? 0,
      target: settings.daily_target,
      followUps: log?.follow_ups_done ?? 0,
      notes: log?.notes ?? "",
    });
  }
  return rows;
}

/** Days in a row (ending today, or yesterday if today isn't done yet) that met the daily target. */
export function currentStreak(apps: Application[], target: number, today: string): number {
  if (target <= 0) return 0;
  const counts = countByDate(apps);
  let day = (counts.get(today) ?? 0) >= target ? today : addDays(today, -1);
  let streak = 0;
  while ((counts.get(day) ?? 0) >= target) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function hasInterview(a: Application, interviewAppIds: Set<string>): boolean {
  return INTERVIEW_STATUSES.has(a.status) || interviewAppIds.has(a.id);
}

export type Summary = {
  total: number;
  today: number;
  thisWeek: number;
  thisMonth: number;
  responded: number;
  interviewed: number;
  offers: number;
  active: number;
  responseRate: number | null;
  interviewRate: number | null;
};

export function summarize(apps: Application[], interviews: Interview[], today: string): Summary {
  const submitted = apps.filter(isSubmitted);
  const weekStart = startOfWeek(today);
  const monthStart = startOfMonth(today);
  const interviewAppIds = new Set(interviews.map((i) => i.application_id).filter(Boolean) as string[]);

  const responded = submitted.filter((a) => RESPONDED_STATUSES.has(a.status) || interviewAppIds.has(a.id)).length;
  const interviewed = submitted.filter((a) => hasInterview(a, interviewAppIds)).length;

  return {
    total: submitted.length,
    today: submitted.filter((a) => a.applied_date === today).length,
    thisWeek: submitted.filter((a) => a.applied_date! >= weekStart && a.applied_date! <= today).length,
    thisMonth: submitted.filter((a) => a.applied_date! >= monthStart && a.applied_date! <= today).length,
    responded,
    interviewed,
    offers: submitted.filter((a) => OFFER_STATUSES.has(a.status)).length,
    active: submitted.filter((a) => !CLOSED_STATUSES.has(a.status)).length,
    responseRate: submitted.length ? responded / submitted.length : null,
    interviewRate: submitted.length ? interviewed / submitted.length : null,
  };
}

export type Breakdown = {
  key: string;
  applied: number;
  responded: number;
  interviewed: number;
  rate: number | null; // response rate
};

/** Group submitted applications by a field (source, CV version, job type...). */
export function breakdownBy(
  apps: Application[],
  interviews: Interview[],
  field: "source" | "cv_version" | "job_type" | "work_mode" | "location",
): Breakdown[] {
  const interviewAppIds = new Set(interviews.map((i) => i.application_id).filter(Boolean) as string[]);
  const groups = new Map<string, Breakdown>();
  for (const a of apps) {
    if (!isSubmitted(a)) continue;
    const key = (a[field] ?? "").trim() || "Not set";
    const g = groups.get(key) ?? { key, applied: 0, responded: 0, interviewed: 0, rate: null };
    g.applied++;
    if (RESPONDED_STATUSES.has(a.status) || interviewAppIds.has(a.id)) g.responded++;
    if (hasInterview(a, interviewAppIds)) g.interviewed++;
    groups.set(key, g);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, rate: g.applied ? g.responded / g.applied : null }))
    .sort((a, b) => b.applied - a.applied);
}

export function statusCounts(apps: Application[]): { status: string; count: number }[] {
  const m = new Map<string, number>();
  for (const a of apps) m.set(a.status, (m.get(a.status) ?? 0) + 1);
  const known = STATUSES.map((s) => ({ status: s as string, count: m.get(s) ?? 0 }));
  const unknown = [...m.entries()]
    .filter(([s]) => !(STATUSES as readonly string[]).includes(s))
    .map(([status, count]) => ({ status, count }));
  return [...known, ...unknown];
}

/** Follow-ups that are due today or overdue, oldest first. */
export function followUpsDue(apps: Application[], today: string): Application[] {
  return apps
    .filter((a) => a.follow_up_date && a.follow_up_date <= today && !CLOSED_STATUSES.has(a.status))
    .sort((a, b) => a.follow_up_date!.localeCompare(b.follow_up_date!));
}

/** Still "Applied" with no reply after `staleDays` days. */
export function staleApplications(apps: Application[], today: string, staleDays: number): Application[] {
  return apps
    .filter((a) => a.status === "Applied" && a.applied_date && daysBetween(a.applied_date, today) >= staleDays)
    .sort((a, b) => a.applied_date!.localeCompare(b.applied_date!));
}

/** "Interested" jobs whose closing date is within the next `days` days (or already passed today). */
export function closingSoon(apps: Application[], today: string, days = 3): Application[] {
  const limit = addDays(today, days);
  return apps
    .filter((a) => a.status === "Interested" && a.closing_date && a.closing_date >= today && a.closing_date <= limit)
    .sort((a, b) => a.closing_date!.localeCompare(b.closing_date!));
}

export function upcomingInterviews(interviews: Interview[], today: string): Interview[] {
  return interviews
    .filter((i) => i.interview_date && i.interview_date >= today && i.result !== "Failed")
    .sort((a, b) =>
      (a.interview_date! + (a.interview_time ?? "")).localeCompare(b.interview_date! + (b.interview_time ?? "")),
    );
}

export function percent(n: number | null): string {
  return n === null ? "–" : `${Math.round(n * 100)}%`;
}
