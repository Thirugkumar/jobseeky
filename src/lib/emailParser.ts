// Reads a job-application confirmation email (as text, e.g. from a Gmail "Print → Save as PDF")
// and guesses the application details. Pure rules, no AI service, so it costs nothing.
// Works best for ITPro.lk, TopJobs, LinkedIn and XpressJobs emails; falls back to common wording.

import type { ApplicationInput } from "./types";

export type ParsedEmail = {
  fields: Partial<ApplicationInput>;
  subject: string | null;
  /** Names of the fields that were found, to show the user what was detected. */
  found: string[];
  /** Things the user should know, e.g. "the company is not named in this email". */
  notes: string[];
};

export const UNDISCLOSED_COMPANY = "Not disclosed";

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const pad = (n: number) => String(n).padStart(2, "0");

function to24h(h: number, m: number, ampm?: string): string {
  if (ampm) {
    const pm = ampm.toLowerCase() === "pm";
    if (pm && h < 12) h += 12;
    if (!pm && h === 12) h = 0;
  }
  return `${pad(h)}:${pad(m)}`;
}

/** Trim quotes, trailing punctuation and filler from a captured name. */
function clean(s: string | undefined | null): string | null {
  if (!s) return null;
  const out = s
    .replace(/[“”"'‘’]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^(the|a|an)\s+/i, "")
    .replace(/[\s.,;:!-]+$/g, "")
    .trim();
  return out.length >= 2 && out.length <= 100 ? out : null;
}

// ---------------------------------------------------------------- source

const SOURCE_RULES: { source: string; test: RegExp }[] = [
  { source: "ITPro", test: /itpro\.lk|\bITPro\b/i },
  { source: "TopJobs", test: /topjobs\.lk|\btop ?jobs\b/i },
  { source: "LinkedIn", test: /linkedin\.com|\blinkedin\b/i },
  { source: "XpressJobs", test: /xpress\.jobs|\bxpress ?jobs\b/i },
];

function detectSource(senderLine: string, subject: string, flat: string): string | null {
  for (const where of [senderLine, subject, flat]) {
    for (const r of SOURCE_RULES) if (r.test.test(where)) return r.source;
  }
  return null;
}

// ---------------------------------------------------------------- date & time

function detectDateTime(flat: string, lines: string[]): { date: string | null; time: string | null } {
  // Gmail: "Sat, Dec 5, 2026 at 12:03 AM"
  let m = flat.match(/\b(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)[a-z]*,?\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4}),?\s+(?:at\s+)?(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
  if (m && MONTHS.includes(m[1].toLowerCase())) {
    return {
      date: `${m[3]}-${pad(MONTHS.indexOf(m[1].toLowerCase()) + 1)}-${pad(+m[2])}`,
      time: to24h(+m[4], +m[5], m[6]),
    };
  }
  // "Date: 5 December 2026 at 00:03" / "5 Dec 2026, 12:03 AM"
  m = flat.match(/\b(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?,?\s+(\d{4}),?\s+(?:at\s+)?(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
  if (m && MONTHS.includes(m[2].toLowerCase())) {
    return {
      date: `${m[3]}-${pad(MONTHS.indexOf(m[2].toLowerCase()) + 1)}-${pad(+m[1])}`,
      time: to24h(+m[4], +m[5], m[6]),
    };
  }
  // Gmail print header as a last resort: "12/5/26, 12:04 AM Gmail - ..." (month/day/year)
  for (const line of lines) {
    const h = line.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4}),\s*(\d{1,2}):(\d{2})\s*([AaPp][Mm])?/);
    if (h) {
      const year = h[3].length === 2 ? 2000 + +h[3] : +h[3];
      return { date: `${year}-${pad(+h[1])}-${pad(+h[2])}`, time: to24h(+h[4], +h[5], h[6]) };
    }
  }
  return { date: null, time: null };
}

// ---------------------------------------------------------------- company & position

// Each rule returns [position, company] (either may be null). First rule with a company wins.
// Where a captured company/position stops: before "through/via/…", a comma, a line break or a sentence end.
// A "." only ends it when followed by a space, so "ITPro.lk" or "Pvt.Ltd" stay whole. "(" is allowed: "(Pvt) Ltd".
const END = String.raw`(?=[ \t]+(?:through|via|on|has|was|is|and|for)\b|[,!\n]|\.(?:\s|$)|$)`;
const BODY_RULES: ((flat: string) => [string | null, string | null] | null)[] = [
  // ITPro: "applying for the position of Web Developer at Stalione Lanka (Pvt) Ltd through ITPro.lk"
  (f) => {
    const m = f.match(new RegExp(String.raw`position of\s+(.+?)\s+at\s+(.+?)` + END, "i"));
    return m ? [m[1], m[2]] : null;
  },
  // "applying for the Software Engineer position at ABC"
  (f) => {
    const m = f.match(new RegExp(String.raw`(?:applying|applied|application)\s+(?:for|to)\s+(?:the\s+)?(.+?)\s+(?:position|role|post|vacancy|job|opening)\s+(?:at|with|in)\s+(.+?)` + END, "i"));
    return m ? [m[1], m[2]] : null;
  },
  // "your application for Software Engineer at ABC"
  (f) => {
    const m = f.match(new RegExp(String.raw`application\s+for\s+(?:the\s+)?(?:position\s+of\s+|role\s+of\s+|post\s+of\s+)?(.+?)\s+(?:at|with)\s+(.+?)` + END, "i"));
    return m ? [m[1], m[2]] : null;
  },
  // LinkedIn: "Your application was sent to ABC"
  (f) => {
    const m = f.match(/application (?:was|has been) (?:sent|submitted) to[ \t]+(.+?)(?=[ \t]+(?:on|via|for)\b|[,!\n]|\.(?:\s|$)|$)/im);
    return m ? [null, m[1]] : null;
  },
  // "Thank you for applying to ABC"
  (f) => {
    const m = f.match(new RegExp(String.raw`thank(?:s| you) for (?:applying|your application) (?:to|at|with)\s+(.+?)` + END, "i"));
    return m ? [null, m[1]] : null;
  },
];

const SUBJECT_RULES: ((s: string) => [string | null, string | null] | null)[] = [
  // ITPro: "Copy of your job application to ABC via ITPro.lk"
  (s) => {
    const m = s.match(/application to\s+(.+?)\s+(?:via|through|on)\s+/i);
    return m ? [null, m[1]] : null;
  },
  // LinkedIn: "Name, your application was sent to ABC"
  (s) => {
    const m = s.match(/application was sent to\s+(.+)$/i);
    return m ? [null, m[1]] : null;
  },
  // "Application for Software Engineer at ABC" / "Application received: Software Engineer - ABC"
  (s) => {
    const m = s.match(/application(?: received)?(?: for|:)\s+(.+?)\s+(?:at|-|–|\|)\s+(.+)$/i);
    return m ? [m[1], m[2]] : null;
  },
];

const POSITION_FALLBACKS: RegExp[] = [
  // ITPro, confidential employer: "applying for the position of Software Engineer (Associate / Mid-Level) through ITPro.lk"
  /position of\s+(.+?)(?=\s+(?:through|via|at|on)\s|[,!]|\.(?:\s|$))/i,
  /interest in the\s+(.+?)\s+(?:position|role|vacancy|opening)/i,
  /(?:position|role|post|vacancy)\s*:\s*(.+?)(?=\s{2,}|\n|$)/i,
  /job title\s*:\s*(.+?)(?=\s{2,}|\n|$)/i,
];

// ---------------------------------------------------------------- job type

const JOB_TYPE_RULES: { type: string; test: RegExp }[] = [
  { type: "Intern / Trainee", test: /\b(intern|internship|trainee)\b/i },
  { type: "QA Engineer", test: /\b(qa|quality assurance|test(ing)? engineer|tester|sdet)\b/i },
  { type: "Full Stack Developer", test: /full[\s-]?stack/i },
  { type: "Backend Developer", test: /back[\s-]?end/i },
  { type: "Frontend Developer", test: /front[\s-]?end|\breact\b|\bangular\b|\bui developer\b/i },
  { type: "Laravel Developer", test: /\b(laravel|php)\b/i },
  { type: "Java Developer", test: /\bjava\b/i },
  { type: "AI / Automation", test: /\b(ai|ml|machine learning|automation|data scien)/i },
  { type: "Software Engineer", test: /\b(software|developer|engineer|programmer)\b/i },
];

function detectJobType(position: string | null): string | null {
  if (!position) return null;
  return JOB_TYPE_RULES.find((r) => r.test.test(position))?.type ?? null;
}

// ---------------------------------------------------------------- job link

const SKIP_LINK = /^mailto:|mail\.google\.com|accounts\.google|\/contact|unsubscribe|privacy|terms|help|support|settings|facebook\.com|twitter\.com|x\.com\/|instagram\.com|youtube\.com|play\.google|apps\.apple/i;

function pickJobLink(links: string[]): string | null {
  const candidates = links.filter((l) => {
    if (!/^https?:\/\//i.test(l) || SKIP_LINK.test(l)) return false;
    try {
      const u = new URL(l);
      return u.pathname.length > 1; // skip bare home pages like https://www.itpro.lk/
    } catch {
      return false;
    }
  });
  const jobLike = candidates.find((l) => /job|vacanc|career|position|opening|linkedin\.com\/(comm\/)?jobs\/view/i.test(l));
  return jobLike ?? candidates[0] ?? null;
}

// ---------------------------------------------------------------- main

export function parseApplicationEmail(rawText: string, links: string[] = []): ParsedEmail {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const flat = lines.join(" ").replace(/\s+/g, " ");
  // Like flat, but keeps real line breaks: a line is only joined to the next one when it looks like
  // a sentence that wrapped (long and not ending in punctuation). Short header lines stay separate,
  // so a company name never runs into the next line.
  const body = lines
    .map((l, i) => l + (i === lines.length - 1 ? "" : l.length >= 75 && !/[.!?:]$/.test(l) ? " " : "\n"))
    .join("")
    .replace(/[ \t]+/g, " ");
  const fields: Partial<ApplicationInput> = { status: "Applied" };
  const found: string[] = [];
  const notes: string[] = [];

  // Subject: in a Gmail print it is the line just before "1 message" / "3 messages".
  let subject: string | null = null;
  const countIdx = lines.findIndex((l) => /^\d+\s+messages?$/i.test(l));
  if (countIdx > 0) subject = lines[countIdx - 1];
  if (!subject) subject = lines.find((l) => /^subject\s*:/i.test(l))?.replace(/^subject\s*:\s*/i, "") ?? null;

  // Sender line: the line before "To: ..." (Gmail) or "From: ..."
  const toIdx = lines.findIndex((l) => /^to\s*:/i.test(l));
  const senderLine = (toIdx > 0 ? lines[toIdx - 1] : lines.find((l) => /^from\s*:/i.test(l))) ?? "";

  // Source
  const source = detectSource(senderLine, subject ?? "", flat);
  if (source) {
    fields.source = source;
    found.push("source");
  }

  // Company & position
  let position: string | null = null;
  let company: string | null = null;
  for (const rule of BODY_RULES) {
    const r = rule(body);
    if (!r) continue;
    position = position ?? clean(r[0]);
    company = company ?? clean(r[1]);
    if (company && position) break;
  }
  if (subject && (!company || !position)) {
    for (const rule of SUBJECT_RULES) {
      const r = rule(subject);
      if (!r) continue;
      position = position ?? clean(r[0]);
      company = company ?? clean(r[1]);
      if (company && position) break;
    }
  }
  if (!position) {
    // LinkedIn puts the job title on the line right after "Your application was sent to <Company>".
    const sentIdx = lines.findLastIndex((l) => /application was sent to/i.test(l));
    const next = sentIdx >= 0 ? lines[sentIdx + 1] : undefined;
    if (next && !/[<@·]|^\d+\s+messages?$|^to\s*:/i.test(next)) position = clean(next);
  }
  if (!position) {
    for (const re of POSITION_FALLBACKS) {
      const m = flat.match(re);
      if (m && clean(m[1])) {
        position = clean(m[1]);
        break;
      }
    }
  }
  if (company) {
    fields.company = company;
    found.push("company");
  } else if (position && /thank(?:s| you) for applying|copy of your (?:job )?application/i.test(flat)) {
    // A real confirmation email that simply doesn't name the employer (confidential job ad).
    fields.company = UNDISCLOSED_COMPANY;
    notes.push("This email does not name the company (the job ad hides it). Saved as “Not disclosed”: change it if you find out.");
  }
  if (position) {
    fields.position = position;
    found.push("position");
    const jt = detectJobType(position);
    if (jt) fields.job_type = jt;
  }

  // Date & time the email was sent = when you applied
  const { date, time } = detectDateTime(flat, lines);
  if (date) {
    fields.applied_date = date;
    found.push("date");
  }
  if (time) fields.applied_time = time;

  // Job link (from PDF link annotations, or URLs written in the text)
  const textLinks = flat.match(/https?:\/\/[^\s<>"')]+/g) ?? [];
  const link = pickJobLink([...links, ...textLinks]);
  if (link) {
    fields.job_link = link;
    found.push("job link");
  }

  // Which of your email addresses you applied with
  const toLine = toIdx >= 0 ? lines[toIdx] : "";
  const email =
    toLine.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ??
    lines.find((l) => /^e-?mail\s*:/i.test(l))?.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0];
  if (email) fields.applied_email = email;

  // Cover letter / message included?
  if (/\bmessage\s*:|cover letter/i.test(flat)) fields.cover_letter = true;

  // CV attachment file name -> remarks
  const remarkLines: string[] = [];
  const cvFile = lines.find((l) => /\.(pdf|docx?)$/i.test(l) && !/^https?:/i.test(l) && l !== subject);
  if (cvFile) remarkLines.push(`CV sent: ${cvFile}`);
  if (subject) remarkLines.push(`From email: ${subject}`);
  if (remarkLines.length) fields.remarks = remarkLines.join("\n");

  return { fields, subject, found, notes };
}
