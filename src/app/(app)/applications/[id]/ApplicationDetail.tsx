"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useData } from "@/components/DataProvider";
import { ApplicationForm } from "@/components/ApplicationForm";
import { InterviewForm } from "@/components/InterviewForm";
import { Button, Card, Dialog, Empty, Notice, Stars, StatusBadge } from "@/components/ui";
import { STATUSES, toInput, type Interview } from "@/lib/types";
import { addDays, daysBetween, formatDate, formatTime, relativeDays } from "@/lib/dates";

export function ApplicationDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { applications, interviews, loading, today, saveApplication, updateApplication, deleteApplication, markFollowUpDone } = useData();
  const [ivDialog, setIvDialog] = useState<{ open: boolean; existing?: Interview }>({ open: false });
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const app = applications.find((a) => a.id === id);
  if (!app) {
    return loading ? (
      <p className="text-sm text-ink-2">Loading…</p>
    ) : (
      <div>
        <p className="text-sm text-ink-2">This application was not found. It may have been deleted.</p>
        <Link href="/applications" className="mt-3 inline-block text-sm font-medium text-primary hover:underline">
          ← Back to applications
        </Link>
      </div>
    );
  }

  const related = interviews
    .filter((i) => i.application_id === app.id)
    .sort((a, b) => (b.interview_date ?? "").localeCompare(a.interview_date ?? ""));
  const input = toInput(app);
  const age = app.applied_date ? daysBetween(app.applied_date, today) : null;

  async function run(action: () => Promise<void>, done?: string) {
    setError(null);
    try {
      await action();
      if (done) setMsg(done);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <Link href="/applications" className="text-sm text-ink-2 hover:text-ink">
        ← Applications
      </Link>

      <div className="mb-5 mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{app.company}</h1>
          <p className="mt-0.5 text-ink-2">{app.position}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-ink-2">
            <StatusBadge status={app.status} />
            {app.applied_date && (
              <span>
                Applied {formatDate(app.applied_date)}
                {app.applied_time ? ` at ${formatTime(app.applied_time)}` : ""}
                {age !== null && age > 0 ? ` · ${age} day${age === 1 ? "" : "s"} ago` : ""}
              </span>
            )}
            <Stars value={app.priority} />
          </div>
        </div>
        {app.job_link && (
          <a href={app.job_link} target="_blank" rel="noopener noreferrer" className="text-sm font-medium text-primary hover:underline">
            Open job ad ↗
          </a>
        )}
      </div>

      {/* Quick actions */}
      <Card className="mb-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-sm font-medium">Change status</span>
            <select
              className="h-10 rounded-lg border border-line bg-surface px-3 text-sm"
              value={app.status}
              onChange={(e) => run(() => updateApplication(app.id, { status: e.target.value }), `Status changed to ${e.target.value}.`)}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          {app.follow_up_date && (
            <div className="flex flex-col gap-1">
              <span className="text-sm font-medium">
                Follow-up {app.follow_up_date <= today ? "due" : ""} {relativeDays(app.follow_up_date, today)}
              </span>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => run(() => markFollowUpDone(app, null), "Follow-up marked as done.")}>
                  ✓ Done
                </Button>
                <Button size="sm" onClick={() => run(() => markFollowUpDone(app, addDays(today, 7)), "Done. Next follow-up in 7 days.")}>
                  ✓ Done, again in 7 days
                </Button>
              </div>
            </div>
          )}
          <Button variant="secondary" onClick={() => setIvDialog({ open: true })}>
            + Add interview
          </Button>
        </div>
        {msg && (
          <div className="mt-3">
            <Notice tone="ok">{msg}</Notice>
          </div>
        )}
        {error && (
          <div className="mt-3">
            <Notice tone="error">{error}</Notice>
          </div>
        )}
      </Card>

      {/* Interviews */}
      <Card title={`Interviews (${related.length})`} className="mb-6">
        {related.length === 0 ? (
          <Empty>No interviews yet.</Empty>
        ) : (
          <ul className="divide-y divide-line">
            {related.map((iv) => (
              <li key={iv.id}>
                <button className="flex w-full items-start justify-between gap-3 py-3 text-left hover:bg-surface-2" onClick={() => setIvDialog({ open: true, existing: iv })}>
                  <div>
                    <div className="text-sm font-medium">{iv.round ?? "Interview"}</div>
                    <div className="text-xs text-ink-2">
                      {formatDate(iv.interview_date)} {formatTime(iv.interview_time)} {iv.mode ? `· ${iv.mode}` : ""}
                    </div>
                    {iv.notes && <p className="mt-1 line-clamp-2 text-xs text-ink-2">{iv.notes}</p>}
                  </div>
                  <StatusBadge status={iv.result} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <h2 className="mb-3 text-lg font-semibold">Details</h2>
      <ApplicationForm
        key={app.updated_at}
        editing
        initial={input}
        submitLabel="Save changes"
        onCancel={() => router.push("/applications")}
        onSaved={async (next) => {
          await saveApplication(next, app.id);
          setMsg("Changes saved.");
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
      />

      <div className="mt-8 border-t border-line pt-6">
        <Button
          variant="danger"
          onClick={() =>
            run(async () => {
              if (!confirm(`Delete the application for ${app.company}? This cannot be undone.`)) return;
              await deleteApplication(app.id);
              router.push("/applications");
            })
          }
        >
          Delete application
        </Button>
      </div>

      <Dialog open={ivDialog.open} onClose={() => setIvDialog({ open: false })} title={ivDialog.existing ? "Edit interview" : "Add interview"}>
        <InterviewForm existing={ivDialog.existing} applicationId={app.id} onDone={() => setIvDialog({ open: false })} />
      </Dialog>
    </div>
  );
}
