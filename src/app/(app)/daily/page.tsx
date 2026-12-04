"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/DataProvider";
import { Notice, PageHeader, cx } from "@/components/ui";
import { dailyRows, currentStreak, isSubmitted } from "@/lib/stats";
import { formatDate, weekday } from "@/lib/dates";

function NotesInput({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  return (
    <input
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => draft !== value && onSave(draft)}
      onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
      placeholder="Add a note…"
      className="h-8 w-full min-w-40 rounded-md border border-transparent bg-transparent px-2 text-sm hover:border-line focus:border-line focus:bg-surface"
    />
  );
}

export default function DailyPage() {
  const { applications, dailyLogs, settings, today, saveDailyLog } = useData();
  const [days, setDays] = useState(30);
  const [error, setError] = useState<string | null>(null);

  const rows = useMemo(() => dailyRows(applications, dailyLogs, settings, today, days), [applications, dailyLogs, settings, today, days]);
  const streak = currentStreak(applications, settings.daily_target, today);
  const byDay = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const a of applications) {
      if (!isSubmitted(a)) continue;
      m.set(a.applied_date!, [...(m.get(a.applied_date!) ?? []), a.company]);
    }
    return m;
  }, [applications]);

  const totalApplied = rows.reduce((s, r) => s + r.applied, 0);
  const totalFollowUps = rows.reduce((s, r) => s + r.followUps, 0);
  const daysHit = rows.filter((r) => r.applied >= r.target).length;
  const avg = rows.length ? totalApplied / rows.length : 0;

  async function save(date: string, patch: { follow_ups_done?: number; notes?: string | null }) {
    setError(null);
    try {
      await saveDailyLog(date, patch);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  }

  return (
    <div>
      <PageHeader
        title="Daily progress"
        subtitle={`Target: ${settings.daily_target} applications a day · change it in Settings`}
        actions={
          <select className="h-9 rounded-lg border border-line bg-surface px-2 text-sm" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period">
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={60}>Last 60 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Applied", value: totalApplied },
          { label: "Average per day", value: avg.toFixed(1) },
          { label: "Days target met", value: `${daysHit} / ${rows.length}` },
          { label: "Current streak", value: `${streak} day${streak === 1 ? "" : "s"}` },
        ].map((t) => (
          <div key={t.label} className="rounded-xl border border-line bg-surface p-4">
            <div className="text-sm text-ink-2">{t.label}</div>
            <div className="mt-1 text-2xl font-semibold">{t.value}</div>
          </div>
        ))}
      </div>

      {error && (
        <div className="mb-3">
          <Notice tone="error">{error}</Notice>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-line bg-surface">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-left text-xs font-medium text-ink-2">
              <th className="px-4 py-2.5">Date</th>
              <th className="px-4 py-2.5 text-right">Applied</th>
              <th className="px-4 py-2.5 text-right">Achieved</th>
              <th className="px-4 py-2.5 text-center">Follow-ups done</th>
              <th className="px-4 py-2.5">Companies</th>
              <th className="px-4 py-2.5">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => {
              const pct = r.target ? r.applied / r.target : 0;
              const met = r.applied >= r.target;
              const companies = byDay.get(r.date) ?? [];
              return (
                <tr key={r.date} className={cx(r.date === today && "bg-surface-2")}>
                  <td className="tabular whitespace-nowrap px-4 py-2">
                    <span className="inline-block w-9 text-ink-2">{weekday(r.date)}</span>
                    {formatDate(r.date)}
                    {r.date === today && <span className="ml-2 text-xs font-medium text-primary">Today</span>}
                  </td>
                  <td className="tabular px-4 py-2 text-right font-medium">
                    {r.applied}
                    <span className="font-normal text-ink-2"> / {r.target}</span>
                  </td>
                  <td className={cx("tabular whitespace-nowrap px-4 py-2 text-right", met ? "font-medium text-ok" : "text-ink-2")}>
                    {met ? "✓ " : ""}
                    {Math.round(pct * 100)}%
                  </td>
                  <td className="px-4 py-2">
                    <div className="flex items-center justify-center gap-1">
                      <button
                        className="h-7 w-7 rounded-md border border-line text-ink-2 hover:bg-surface-2 disabled:opacity-40"
                        disabled={r.followUps === 0}
                        onClick={() => save(r.date, { follow_ups_done: Math.max(0, r.followUps - 1) })}
                        aria-label={`One less follow-up on ${r.date}`}
                      >
                        −
                      </button>
                      <span className="tabular w-6 text-center">{r.followUps}</span>
                      <button
                        className="h-7 w-7 rounded-md border border-line text-ink-2 hover:bg-surface-2"
                        onClick={() => save(r.date, { follow_ups_done: r.followUps + 1 })}
                        aria-label={`One more follow-up on ${r.date}`}
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="max-w-64 truncate px-4 py-2 text-ink-2" title={companies.join(", ")}>
                    {companies.length ? companies.join(", ") : r.date === today ? <Link href="/applications/new" className="text-primary hover:underline">Add one</Link> : ""}
                  </td>
                  <td className="px-2 py-1">
                    <NotesInput key={r.notes} value={r.notes} onSave={(v) => save(r.date, { notes: v || null })} />
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t border-line text-sm font-medium">
              <td className="px-4 py-2.5">Total</td>
              <td className="tabular px-4 py-2.5 text-right">{totalApplied}</td>
              <td />
              <td className="tabular px-4 py-2.5 text-center">{totalFollowUps}</td>
              <td colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
