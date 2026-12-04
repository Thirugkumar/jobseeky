"use client";

import { useMemo, useState } from "react";
import { useData } from "./DataProvider";
import { Button, Field, Notice, Select, TextArea, TextInput } from "./ui";
import {
  INTERVIEW_MODES,
  INTERVIEW_RESULTS,
  INTERVIEW_ROUNDS,
  STATUSES,
  type Interview,
  type InterviewInput,
} from "@/lib/types";
import { emptyInterview, toInput } from "@/lib/types";

/** Which application status an interview round implies. */
function statusForInterview(iv: InterviewInput): string | null {
  if (iv.result === "Offer Received") return "Offer Received";
  switch (iv.round) {
    case "HR Screening":
      return "HR Screening";
    case "Technical Interview":
    case "Coding Test":
    case "Assignment":
      return "Technical Interview";
    case "Manager Interview":
    case "Final Interview":
      return "Final Interview";
    default:
      return null;
  }
}

const PROGRESS = STATUSES.slice(1, 7) as readonly string[]; // Applied → Selected

export function InterviewForm({
  existing,
  applicationId,
  onDone,
}: {
  existing?: Interview;
  applicationId?: string;
  onDone: () => void;
}) {
  const { applications, saveInterview, deleteInterview, updateApplication, today } = useData();
  const [form, setForm] = useState<InterviewInput>(() => {
    if (existing) return toInput(existing);
    const base = emptyInterview(today);
    const app = applications.find((a) => a.id === applicationId);
    return app ? { ...base, application_id: app.id, company: app.company, position: app.position } : base;
  });
  const [syncStatus, setSyncStatus] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof InterviewInput>(k: K, v: InterviewInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const text = (k: keyof InterviewInput) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    set(k, (e.target.value === "" ? null : e.target.value) as never);

  const appOptions = useMemo(
    () =>
      [...applications]
        .filter((a) => a.status !== "Interested")
        .sort((a, b) => a.company.localeCompare(b.company))
        .map((a) => ({ id: a.id, label: `${a.company} – ${a.position || "(no position)"}` })),
    [applications],
  );

  const linkedApp = applications.find((a) => a.id === form.application_id) ?? null;
  const impliedStatus = statusForInterview(form);
  const willUpgrade =
    linkedApp &&
    impliedStatus &&
    PROGRESS.indexOf(impliedStatus) > PROGRESS.indexOf(linkedApp.status) &&
    PROGRESS.includes(linkedApp.status);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input: InterviewInput = { ...form, company: form.company.trim() };
      // Moved to another date/time? Allow the "starts soon" reminder to be sent again.
      if (existing && "reminder_sent_at" in existing && (existing.interview_date !== form.interview_date || existing.interview_time !== form.interview_time)) {
        input.reminder_sent_at = null;
      }
      await saveInterview(input, existing?.id);
      if (syncStatus && willUpgrade && linkedApp && impliedStatus) {
        await updateApplication(linkedApp.id, { status: impliedStatus });
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Linked application" className="sm:col-span-2">
        <select
          className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm"
          value={form.application_id ?? ""}
          onChange={(e) => {
            const app = applications.find((a) => a.id === e.target.value);
            setForm((f) => ({
              ...f,
              application_id: app?.id ?? null,
              company: app ? app.company : f.company,
              position: app ? app.position : f.position,
            }));
          }}
        >
          <option value="">Not linked</option>
          {appOptions.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Company name *">
        <TextInput required value={form.company} onChange={(e) => set("company", e.target.value)} />
      </Field>
      <Field label="Job position">
        <TextInput value={form.position ?? ""} onChange={text("position")} />
      </Field>
      <Field label="Interview date">
        <TextInput type="date" value={form.interview_date ?? ""} onChange={text("interview_date")} />
      </Field>
      <Field label="Time">
        <TextInput type="time" value={form.interview_time?.slice(0, 5) ?? ""} onChange={text("interview_time")} />
      </Field>
      <Field label="Round">
        <Select options={INTERVIEW_ROUNDS} value={form.round ?? ""} onChange={text("round")} />
      </Field>
      <Field label="Mode">
        <Select options={INTERVIEW_MODES} value={form.mode ?? ""} onChange={text("mode")} />
      </Field>
      <Field label="Interviewer">
        <TextInput value={form.interviewer ?? ""} onChange={text("interviewer")} />
      </Field>
      <Field label="Result">
        <Select options={INTERVIEW_RESULTS} placeholder="Select result" value={form.result} onChange={(e) => set("result", e.target.value || "Pending")} />
      </Field>
      <Field label="Questions asked / notes / what to improve" className="sm:col-span-2">
        <TextArea rows={5} value={form.notes ?? ""} onChange={text("notes")} />
      </Field>

      {willUpgrade && (
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" className="h-4 w-4 accent-[var(--primary)]" checked={syncStatus} onChange={(e) => setSyncStatus(e.target.checked)} />
          Also change the application status from “{linkedApp!.status}” to “{impliedStatus}”
        </label>
      )}

      {error && (
        <div className="sm:col-span-2">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="flex flex-wrap gap-2 sm:col-span-2">
        <Button type="submit" variant="primary" disabled={busy}>
          {busy ? "Saving…" : existing ? "Save changes" : "Add interview"}
        </Button>
        <Button type="button" onClick={onDone}>
          Cancel
        </Button>
        {existing && (
          <Button
            type="button"
            variant="danger"
            className="ml-auto"
            disabled={busy}
            onClick={async () => {
              if (!confirm("Delete this interview?")) return;
              setBusy(true);
              try {
                await deleteInterview(existing.id);
                onDone();
              } catch (err) {
                setError(err instanceof Error ? err.message : String(err));
                setBusy(false);
              }
            }}
          >
            Delete
          </Button>
        )}
      </div>
    </form>
  );
}
