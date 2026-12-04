"use client";

import { useMemo, useState, type ReactNode } from "react";
import { useData } from "./DataProvider";
import { Button, ComboInput, Field, Notice, Select, TextArea, TextInput, cx } from "./ui";
import {
  COMPANY_SIZES,
  CV_VERSIONS,
  JOB_TYPES,
  LOCATIONS,
  SOURCES,
  STATUSES,
  WORK_MODES,
  type ApplicationInput,
} from "@/lib/types";
import { addDays } from "@/lib/dates";

function Section({ title, defaultOpen, children }: { title: string; defaultOpen?: boolean; children: ReactNode }) {
  return (
    <details open={defaultOpen} className="group rounded-xl border border-line bg-surface">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold">
        {title}
        <span className="text-ink-2 transition-transform group-open:rotate-180" aria-hidden>
          ▾
        </span>
      </summary>
      <div className="grid gap-4 border-t border-line p-4 sm:grid-cols-2">{children}</div>
    </details>
  );
}

const hasAny = (a: ApplicationInput, keys: (keyof ApplicationInput)[]) => keys.some((k) => a[k] !== null && a[k] !== "" && a[k] !== false);

export function ApplicationForm({
  initial,
  submitLabel,
  onSaved,
  onCancel,
  editing,
}: {
  initial: ApplicationInput;
  submitLabel: string;
  onSaved: (input: ApplicationInput) => Promise<void>;
  onCancel: () => void;
  editing?: boolean;
}) {
  const { applications, today } = useData();
  const [form, setForm] = useState<ApplicationInput>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Suggestions from what you've typed before
  const suggest = useMemo(() => {
    const uniq = (vals: (string | null)[], base: string[] = []) =>
      [...new Set([...base, ...(vals.filter(Boolean) as string[])])].sort((a, b) => a.localeCompare(b));
    return {
      jobType: uniq(applications.map((a) => a.job_type), JOB_TYPES),
      location: uniq(applications.map((a) => a.location), LOCATIONS),
      cv: uniq(applications.map((a) => a.cv_version), CV_VERSIONS),
      industry: uniq(applications.map((a) => a.industry), ["IT / Software", "Banking / Finance", "Telecom", "E-commerce", "Healthcare", "Education", "Government"]),
      appliedEmail: uniq(applications.map((a) => a.applied_email)),
      companies: uniq(applications.map((a) => a.company)),
    };
  }, [applications]);

  const set = <K extends keyof ApplicationInput>(key: K, value: ApplicationInput[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof ApplicationInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    set(key, (e.target.value === "" ? null : e.target.value) as never);
  const num = (key: "expected_salary" | "offered_salary") => (e: React.ChangeEvent<HTMLInputElement>) =>
    set(key, e.target.value === "" ? null : Number(e.target.value));

  const duplicate = useMemo(() => {
    if (editing || !form.company.trim()) return null;
    const c = form.company.trim().toLowerCase();
    const p = form.position.trim().toLowerCase();
    return applications.find((a) => a.company.trim().toLowerCase() === c && (!p || a.position.trim().toLowerCase() === p)) ?? null;
  }, [applications, editing, form.company, form.position]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const clean: ApplicationInput = {
        ...form,
        company: form.company.trim(),
        position: form.position.trim(),
        // "Interested" jobs can have no applied date; anything else defaults to today.
        applied_date: form.applied_date ?? (form.status === "Interested" ? null : today),
      };
      await onSaved(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  const followUpBase = form.applied_date ?? today;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      {/* --- Basics (always open) --- */}
      <div className="grid gap-4 rounded-xl border border-line bg-surface p-4 sm:grid-cols-2">
        <Field label="Company name *">
          <ComboInput id="company" options={suggest.companies} required autoFocus={!editing} value={form.company} onChange={(e) => set("company", e.target.value)} />
        </Field>
        <Field label="Job position *">
          <TextInput required value={form.position} onChange={(e) => set("position", e.target.value)} placeholder="e.g. Associate Software Engineer" />
        </Field>
        <Field label="Job type">
          <ComboInput id="job_type" options={suggest.jobType} value={form.job_type ?? ""} onChange={text("job_type")} />
        </Field>
        <Field label="Source">
          <Select options={SOURCES} value={form.source ?? ""} onChange={text("source")} />
        </Field>
        <Field label="Job link" className="sm:col-span-2">
          <TextInput type="url" inputMode="url" placeholder="https://…" value={form.job_link ?? ""} onChange={text("job_link")} />
        </Field>
        <Field label="Status">
          <Select
            options={STATUSES}
            placeholder="Select status"
            value={form.status}
            onChange={(e) => {
              const status = e.target.value || "Applied";
              setForm((f) => ({
                ...f,
                status,
                applied_date: f.applied_date ?? (status !== "Interested" ? today : null),
              }));
            }}
          />
        </Field>
        <Field label="CV version">
          <ComboInput id="cv_version" options={suggest.cv} value={form.cv_version ?? ""} onChange={text("cv_version")} />
        </Field>
        <Field label="Applied date">
          <TextInput type="date" value={form.applied_date ?? ""} onChange={text("applied_date")} />
        </Field>
        <Field label="Applied time">
          <TextInput type="time" value={form.applied_time?.slice(0, 5) ?? ""} onChange={text("applied_time")} />
        </Field>
        <Field label="Closing date / deadline">
          <TextInput type="date" value={form.closing_date ?? ""} onChange={text("closing_date")} />
        </Field>
        <Field label="Follow-up date">
          <TextInput type="date" value={form.follow_up_date ?? ""} onChange={text("follow_up_date")} />
          <div className="mt-1 flex flex-wrap gap-1.5">
            {[3, 7, 14].map((d) => (
              <button
                key={d}
                type="button"
                className="rounded-md border border-line px-2 py-0.5 text-xs text-ink-2 hover:bg-surface-2 hover:text-ink"
                onClick={() => set("follow_up_date", addDays(followUpBase, d))}
              >
                +{d} days
              </button>
            ))}
            {form.follow_up_date && (
              <button type="button" className="px-1 text-xs text-ink-2 hover:text-ink" onClick={() => set("follow_up_date", null)}>
                Clear
              </button>
            )}
          </div>
        </Field>
      </div>

      {duplicate && (
        <Notice tone="error">
          ⚠ You already have <strong>{duplicate.company}</strong>
          {duplicate.position ? ` – ${duplicate.position}` : ""} ({duplicate.status}
          {duplicate.applied_date ? `, applied ${duplicate.applied_date}` : ""}). Save anyway if this is a different job.
        </Notice>
      )}

      <Section title="Location & work mode" defaultOpen={editing ? hasAny(form, ["location", "work_mode"]) : true}>
        <Field label="Location">
          <ComboInput id="location" options={suggest.location} value={form.location ?? ""} onChange={text("location")} />
        </Field>
        <Field label="Work mode">
          <Select options={WORK_MODES} value={form.work_mode ?? ""} onChange={text("work_mode")} />
        </Field>
      </Section>

      <Section title="Job details" defaultOpen={editing && hasAny(form, ["experience_required", "key_skills", "industry", "company_size", "jd_notes"])}>
        <Field label="Experience required">
          <TextInput placeholder="e.g. 0–1 years" value={form.experience_required ?? ""} onChange={text("experience_required")} />
        </Field>
        <Field label="Industry">
          <ComboInput id="industry" options={suggest.industry} value={form.industry ?? ""} onChange={text("industry")} />
        </Field>
        <Field label="Company size">
          <Select options={COMPANY_SIZES} placeholder="Select employees" value={form.company_size ?? ""} onChange={text("company_size")} />
        </Field>
        <Field label="Key skills">
          <TextInput placeholder="e.g. Java, Spring Boot, MySQL" value={form.key_skills ?? ""} onChange={text("key_skills")} />
        </Field>
        <Field label="Job description notes" className="sm:col-span-2">
          <TextArea rows={4} placeholder="Paste key points from the job ad" value={form.jd_notes ?? ""} onChange={text("jd_notes")} />
        </Field>
      </Section>

      <Section title="Contact / recruiter" defaultOpen={editing && hasAny(form, ["contact_name", "contact_email", "contact_phone", "applied_email"])}>
        <Field label="Contact name">
          <TextInput value={form.contact_name ?? ""} onChange={text("contact_name")} />
        </Field>
        <Field label="Contact email">
          <TextInput type="email" value={form.contact_email ?? ""} onChange={text("contact_email")} />
        </Field>
        <Field label="Contact phone">
          <TextInput type="tel" value={form.contact_phone ?? ""} onChange={text("contact_phone")} />
        </Field>
        <Field label="Applied with (your email)">
          <ComboInput id="applied_email" type="email" options={suggest.appliedEmail} value={form.applied_email ?? ""} onChange={text("applied_email")} />
        </Field>
      </Section>

      <Section title="Salary & priority" defaultOpen={editing && hasAny(form, ["salary", "expected_salary", "offered_salary", "priority", "cover_letter"])}>
        <Field label="Advertised salary" hint="As written in the job ad">
          <TextInput placeholder="e.g. 150,000 – 200,000 LKR" value={form.salary ?? ""} onChange={text("salary")} />
        </Field>
        <Field label="Expected salary (LKR / month)">
          <TextInput type="number" inputMode="numeric" min={0} value={form.expected_salary ?? ""} onChange={num("expected_salary")} />
        </Field>
        <Field label="Offered salary (LKR / month)">
          <TextInput type="number" inputMode="numeric" min={0} value={form.offered_salary ?? ""} onChange={num("offered_salary")} />
        </Field>
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium">Priority / interest</span>
          <div className="flex gap-1" role="radiogroup" aria-label="Priority">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={form.priority === n}
                aria-label={`${n} of 5`}
                onClick={() => set("priority", form.priority === n ? null : n)}
                className={cx("text-2xl leading-none", form.priority && n <= form.priority ? "text-amber-500" : "text-line hover:text-amber-300")}
              >
                ★
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm font-medium">
          <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={form.cover_letter} onChange={(e) => set("cover_letter", e.target.checked)} />
          Cover letter sent
        </label>
      </Section>

      <div className="rounded-xl border border-line bg-surface p-4">
        <Field label="Remarks">
          <TextArea value={form.remarks ?? ""} onChange={text("remarks")} />
        </Field>
      </div>

      {error && <Notice tone="error">{error}</Notice>}

      <div className="sticky bottom-[88px] z-10 -mx-4 flex gap-2 border-t border-line bg-page/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        <Button type="submit" variant="primary" disabled={busy} className="flex-1 md:flex-none">
          {busy ? "Saving…" : submitLabel}
        </Button>
        <Button type="button" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
