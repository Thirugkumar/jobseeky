import { PORTFOLIO_URL } from "./site";

export type Application = {
  id: string;
  applied_date: string | null; // YYYY-MM-DD
  applied_time: string | null; // HH:MM[:SS]
  company: string;
  position: string;
  job_type: string | null;
  job_link: string | null;
  source: string | null;
  status: string;
  location: string | null;
  work_mode: string | null;
  experience_required: string | null;
  key_skills: string | null;
  industry: string | null;
  company_size: string | null;
  jd_notes: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  applied_email: string | null;
  cv_version: string | null;
  cover_letter: boolean;
  salary: string | null;
  expected_salary: number | null;
  offered_salary: number | null;
  priority: number | null;
  closing_date: string | null;
  follow_up_date: string | null;
  remarks: string | null;
  created_at: string;
  updated_at: string;
};

export type ApplicationInput = Omit<Application, "id" | "created_at" | "updated_at">;

export type Interview = {
  id: string;
  application_id: string | null;
  interview_date: string | null;
  interview_time: string | null;
  company: string;
  position: string | null;
  round: string | null;
  mode: string | null;
  interviewer: string | null;
  result: string;
  notes: string | null;
  /** Set by the server when the "starts soon" push was sent. */
  reminder_sent_at?: string | null;
  created_at: string;
  updated_at: string;
};

export type InterviewInput = Omit<Interview, "id" | "created_at" | "updated_at">;

export type DailyLog = {
  id: string;
  log_date: string;
  follow_ups_done: number;
  notes: string | null;
};

export type Settings = {
  daily_target: number;
  stale_days: number;
  /** Your links, to copy into job application forms. Portfolio is the primary one. */
  portfolio_url: string | null;
  linkedin_url: string | null;
  github_url: string | null;
  /** Notifications: your time zone, and which notifications you want. */
  timezone: string;
  notify_daily: boolean;
  notify_interviews: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  daily_target: 10,
  stale_days: 14,
  portfolio_url: PORTFOLIO_URL,
  linkedin_url: null,
  github_url: null,
  timezone: "Asia/Colombo",
  notify_daily: true,
  notify_interviews: true,
};

/** Merge a settings row from the database with the defaults (empty values keep the default portfolio). */
export function normalizeSettings(row: Partial<Settings> | undefined): Settings {
  return {
    daily_target: row?.daily_target ?? DEFAULT_SETTINGS.daily_target,
    stale_days: row?.stale_days ?? DEFAULT_SETTINGS.stale_days,
    portfolio_url: row?.portfolio_url || DEFAULT_SETTINGS.portfolio_url,
    linkedin_url: row?.linkedin_url || null,
    github_url: row?.github_url || null,
    timezone: row?.timezone || DEFAULT_SETTINGS.timezone,
    notify_daily: row?.notify_daily ?? true,
    notify_interviews: row?.notify_interviews ?? true,
  };
}

// ---- Dropdown lists (same as the Excel tracker, plus a few extras) ----

export const STATUSES = [
  "Interested",
  "Applied",
  "HR Screening",
  "Technical Interview",
  "Final Interview",
  "Offer Received",
  "Selected",
  "Rejected",
  "No Response",
  "Withdrawn",
] as const;

/** Statuses where the company has replied in some way. */
export const RESPONDED_STATUSES = new Set([
  "HR Screening",
  "Technical Interview",
  "Final Interview",
  "Offer Received",
  "Selected",
  "Rejected",
]);

/** Statuses that mean you reached at least one interview. */
export const INTERVIEW_STATUSES = new Set([
  "HR Screening",
  "Technical Interview",
  "Final Interview",
  "Offer Received",
  "Selected",
]);

export const OFFER_STATUSES = new Set(["Offer Received", "Selected"]);

/** Finished applications: no follow-up needed. */
export const CLOSED_STATUSES = new Set(["Selected", "Rejected", "No Response", "Withdrawn"]);

export const JOB_TYPES = [
  "Software Engineer",
  "Backend Developer",
  "Frontend Developer",
  "Full Stack Developer",
  "Java Developer",
  "Laravel Developer",
  "AI / Automation",
  "QA Engineer",
  "Intern / Trainee",
  "Other",
];

export const SOURCES = [
  "LinkedIn",
  "TopJobs",
  "ITPro",
  "XpressJobs",
  "Company Website",
  "Referral",
  "Email",
  "Facebook / WhatsApp",
  "Other",
];

export const LOCATIONS = ["Colombo", "Jaffna", "Kandy", "Galle", "Other Sri Lanka", "Overseas"];

export const WORK_MODES = ["Onsite", "Remote", "Hybrid"];

export const CV_VERSIONS = ["General CV", "Backend CV", "Full Stack CV", "Java CV", "Laravel CV", "Other"];

export const COMPANY_SIZES = ["1-10", "11-50", "51-200", "201-1000", "1000+"];

export const INTERVIEW_ROUNDS = [
  "HR Screening",
  "Technical Interview",
  "Coding Test",
  "Assignment",
  "Manager Interview",
  "Final Interview",
  "Other",
];

export const INTERVIEW_MODES = ["Online", "Onsite", "Phone"];

export const INTERVIEW_RESULTS = ["Pending", "Passed", "Failed", "Rescheduled", "Offer Received"];

export function emptyApplication(today: string, nowTime: string): ApplicationInput {
  return {
    applied_date: today,
    applied_time: nowTime,
    company: "",
    position: "",
    job_type: null,
    job_link: null,
    source: null,
    status: "Applied",
    location: null,
    work_mode: null,
    experience_required: null,
    key_skills: null,
    industry: null,
    company_size: null,
    jd_notes: null,
    contact_name: null,
    contact_email: null,
    contact_phone: null,
    applied_email: null,
    cv_version: null,
    cover_letter: false,
    salary: null,
    expected_salary: null,
    offered_salary: null,
    priority: null,
    closing_date: null,
    follow_up_date: null,
    remarks: null,
  };
}

export function emptyInterview(today: string): InterviewInput {
  return {
    application_id: null,
    interview_date: today,
    interview_time: null,
    company: "",
    position: null,
    round: "HR Screening",
    mode: "Online",
    interviewer: null,
    result: "Pending",
    notes: null,
  };
}

/** Drop the database-managed columns so a row can be edited in a form. */
export function toInput<T extends { id: string; created_at: string; updated_at: string }>(
  row: T,
): Omit<T, "id" | "created_at" | "updated_at"> {
  const copy: Partial<T> = { ...row };
  delete copy.id;
  delete copy.created_at;
  delete copy.updated_at;
  return copy as Omit<T, "id" | "created_at" | "updated_at">;
}
