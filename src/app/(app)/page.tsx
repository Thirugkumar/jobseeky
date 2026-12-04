"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/DataProvider";
import { BarList, DailyColumns } from "@/components/charts";
import { MyLinks } from "@/components/MyLinks";
import { Button, Card, Empty, Notice, StatusBadge, cx } from "@/components/ui";
import {
  breakdownBy,
  closingSoon,
  currentStreak,
  dailyRows,
  followUpsDue,
  percent,
  staleApplications,
  statusCounts,
  summarize,
  upcomingInterviews,
} from "@/lib/stats";
import { addDays, daysBetween, formatDate, formatTime, relativeDays, weekday } from "@/lib/dates";
import type { Application } from "@/lib/types";

function Tile({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <div className="text-sm text-ink-2">{label}</div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
      {note && <div className="mt-0.5 text-xs text-ink-2">{note}</div>}
    </div>
  );
}

function AppLine({ a, children, meta }: { a: Application; children?: React.ReactNode; meta: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2.5">
      <div className="min-w-0">
        <Link href={`/applications/${a.id}`} className="font-medium hover:text-primary hover:underline">
          {a.company}
        </Link>
        <span className="text-sm text-ink-2"> · {a.position}</span>
        <div className="text-xs text-ink-2">{meta}</div>
      </div>
      {children && <div className="flex gap-1.5">{children}</div>}
    </li>
  );
}

export default function DashboardPage() {
  const { applications, interviews, dailyLogs, settings, today, loading, error, markFollowUpDone, updateApplication } = useData();
  const [actionError, setActionError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const s = useMemo(() => summarize(applications, interviews, today), [applications, interviews, today]);
  const rows30 = useMemo(() => dailyRows(applications, dailyLogs, settings, today, 30), [applications, dailyLogs, settings, today]);
  const streak = useMemo(() => currentStreak(applications, settings.daily_target, today), [applications, settings.daily_target, today]);
  const due = useMemo(() => followUpsDue(applications, today), [applications, today]);
  const stale = useMemo(() => staleApplications(applications, today, settings.stale_days), [applications, today, settings.stale_days]);
  const closing = useMemo(() => closingSoon(applications, today, 3), [applications, today]);
  const upcoming = useMemo(() => upcomingInterviews(interviews, today).slice(0, 5), [interviews, today]);
  const bySource = useMemo(() => breakdownBy(applications, interviews, "source"), [applications, interviews]);
  const byCv = useMemo(() => breakdownBy(applications, interviews, "cv_version"), [applications, interviews]);
  const byType = useMemo(() => breakdownBy(applications, interviews, "job_type"), [applications, interviews]);
  const statuses = useMemo(() => statusCounts(applications).filter((x) => x.count > 0), [applications]);

  const target = settings.daily_target;
  const todayPct = target ? Math.min(1, s.today / target) : 0;
  const remaining = Math.max(0, target - s.today);

  async function act(id: string, fn: () => Promise<void>) {
    setBusyId(id);
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-sm text-ink-2">
            {weekday(today)}, {formatDate(today)}
          </p>
        </div>
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {actionError && <Notice tone="error">{actionError}</Notice>}

      {/* Today */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="text-sm text-ink-2">Applied today</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-5xl font-semibold tracking-tight">{s.today}</span>
              <span className="text-lg text-ink-2">/ {target}</span>
            </div>
            <div className="mt-1 text-sm text-ink-2">
              {remaining === 0 ? (
                <span className="font-medium text-ok">✓ Daily target reached. Well done!</span>
              ) : (
                `${remaining} more to reach today's target`
              )}
              {streak > 0 && ` · 🔥 ${streak}-day streak`}
            </div>
          </div>
          <Link href="/applications/new" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover">
            + Add application
          </Link>
        </div>
        {/* meter: same-hue track */}
        <div
          className="mt-4 h-2 overflow-hidden rounded-full"
          style={{ background: "var(--series-1-muted)" }}
          role="progressbar"
          aria-label="Today's progress"
          aria-valuemin={0}
          aria-valuemax={target}
          aria-valuenow={s.today}
        >
          <div className="h-full rounded-full transition-[width]" style={{ width: `${todayPct * 100}%`, background: "var(--series-1)" }} />
        </div>
      </section>

      {/* Key numbers */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="This week" value={s.thisWeek} note="since Monday" />
        <Tile label="This month" value={s.thisMonth} />
        <Tile label="Total applied" value={s.total} note={`${s.active} still active`} />
        <Tile label="Response rate" value={percent(s.responseRate)} note={`${s.responded} replied`} />
        <Tile label="Interview rate" value={percent(s.interviewRate)} note={`${s.interviewed} reached interview`} />
        <Tile label="Offers" value={s.offers} />
      </div>

      <MyLinks />

      {/* To-do */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title={`Follow-ups due (${due.length})`}>
          {due.length === 0 ? (
            <Empty>Nothing to follow up today.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {due.slice(0, 8).map((a) => (
                <AppLine
                  key={a.id}
                  a={a}
                  meta={
                    <span className={cx(a.follow_up_date! < today && "font-medium text-bad")}>
                      Due {relativeDays(a.follow_up_date!, today)}
                      {a.contact_email ? ` · ${a.contact_email}` : ""}
                    </span>
                  }
                >
                  <Button size="sm" disabled={busyId === a.id} onClick={() => act(a.id, () => markFollowUpDone(a, null))}>
                    ✓ Done
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busyId === a.id} onClick={() => act(a.id, () => markFollowUpDone(a, addDays(today, 7)))} title="Done, and remind me again in 7 days">
                    +7d
                  </Button>
                </AppLine>
              ))}
            </ul>
          )}
          {due.length > 8 && <p className="pt-2 text-xs text-ink-2">+ {due.length - 8} more (sort Applications by follow-up date)</p>}
        </Card>

        <Card title={`Upcoming interviews (${upcoming.length})`} action={<Link href="/interviews" className="text-xs text-primary hover:underline">All interviews</Link>}>
          {upcoming.length === 0 ? (
            <Empty>No interviews scheduled yet. Keep going!</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {upcoming.map((iv) => (
                <li key={iv.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div className="min-w-0">
                    <div className="font-medium">{iv.company}</div>
                    <div className="text-xs text-ink-2">
                      {iv.round} · {weekday(iv.interview_date!)} {formatDate(iv.interview_date)} {formatTime(iv.interview_time)} ({relativeDays(iv.interview_date!, today)})
                    </div>
                  </div>
                  <StatusBadge status={iv.result} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card
          title={`No reply after ${settings.stale_days}+ days (${stale.length})`}
          action={
            stale.length > 1 ? (
              <Button
                size="sm"
                variant="ghost"
                disabled={busyId === "all-stale"}
                onClick={() =>
                  act("all-stale", async () => {
                    if (!confirm(`Mark all ${stale.length} as "No Response"?`)) return;
                    for (const a of stale) await updateApplication(a.id, { status: "No Response" });
                  })
                }
              >
                Mark all No Response
              </Button>
            ) : undefined
          }
        >
          {stale.length === 0 ? (
            <Empty>No old applications waiting for a reply.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {stale.slice(0, 8).map((a) => (
                <AppLine key={a.id} a={a} meta={`Applied ${daysBetween(a.applied_date!, today)} days ago${a.source ? ` via ${a.source}` : ""}`}>
                  <Button size="sm" variant="ghost" disabled={busyId === a.id} onClick={() => act(a.id, () => updateApplication(a.id, { status: "No Response" }))}>
                    No Response
                  </Button>
                </AppLine>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Deadlines in the next 3 days (${closing.length})`}>
          {closing.length === 0 ? (
            <Empty>No saved jobs closing soon. Save jobs as “Interested” with a closing date to see them here.</Empty>
          ) : (
            <ul className="divide-y divide-line">
              {closing.map((a) => (
                <AppLine key={a.id} a={a} meta={`Closes ${relativeDays(a.closing_date!, today)} (${formatDate(a.closing_date)})`}>
                  {a.job_link && (
                    <a href={a.job_link} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center rounded-lg border border-line px-3 text-sm hover:bg-surface-2">
                      Apply ↗
                    </a>
                  )}
                </AppLine>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {/* Trend */}
      <Card title="Applications per day – last 30 days" action={<Link href="/daily" className="text-xs text-primary hover:underline">Daily log</Link>}>
        {loading && !applications.length ? <Empty>Loading…</Empty> : <DailyColumns rows={rows30} target={target} />}
      </Card>

      {/* What works */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card title="By source">
          <BarList
            items={bySource.map((b) => ({ key: b.key, value: b.applied, extra: percent(b.rate), title: `${b.responded} of ${b.applied} replied` }))}
            valueLabel="Applications"
            extraLabel="Reply rate"
            emptyText="No data yet."
          />
          {bySource.length > 0 && <p className="mt-2 text-xs text-ink-2">Bar = applications · right = % that got a reply</p>}
        </Card>
        <Card title="By CV version">
          <BarList
            items={byCv.map((b) => ({ key: b.key, value: b.applied, extra: percent(b.rate), title: `${b.responded} of ${b.applied} replied` }))}
            valueLabel="Applications"
            extraLabel="Reply rate"
            emptyText="No data yet."
          />
          {byCv.length > 0 && <p className="mt-2 text-xs text-ink-2">Compare which CV gets more replies.</p>}
        </Card>
        <Card title="By status">
          <BarList items={statuses.map((x) => ({ key: x.status, value: x.count }))} valueLabel="Applications" emptyText="No data yet." />
        </Card>
      </div>

      {byType.length > 1 && (
        <Card title="By job type">
          <BarList
            items={byType.map((b) => ({ key: b.key, value: b.applied, extra: percent(b.rate), title: `${b.responded} of ${b.applied} replied` }))}
            valueLabel="Applications"
            extraLabel="Reply rate"
            emptyText="No data yet."
          />
        </Card>
      )}
    </div>
  );
}
