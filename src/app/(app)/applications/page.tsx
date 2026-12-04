"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/DataProvider";
import { Button, Empty, Notice, PageHeader, Stars, StatusBadge, cx } from "@/components/ui";
import { CLOSED_STATUSES, SOURCES, STATUSES, type Application } from "@/lib/types";
import { daysBetween, formatDate, formatShortDate } from "@/lib/dates";
import { exportWorkbook } from "@/lib/excel";

type Sort = "newest" | "oldest" | "company" | "priority" | "followup";

const selectCls = "h-9 rounded-lg border border-line bg-surface px-2 text-sm";

export default function ApplicationsPage() {
  const { applications, interviews, dailyLogs, today, loading, error, updateApplication } = useData();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("active");
  const [source, setSource] = useState("");
  const [jobType, setJobType] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [rowError, setRowError] = useState<string | null>(null);

  const jobTypes = useMemo(() => [...new Set(applications.map((a) => a.job_type).filter(Boolean) as string[])].sort(), [applications]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = applications.filter((a) => {
      if (status === "active" && CLOSED_STATUSES.has(a.status)) return false;
      if (status && status !== "active" && a.status !== status) return false;
      if (source && a.source !== source) return false;
      if (jobType && a.job_type !== jobType) return false;
      if (needle) {
        const hay = [a.company, a.position, a.key_skills, a.remarks, a.location, a.contact_name, a.jd_notes].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
    const by: Record<Sort, (a: Application, b: Application) => number> = {
      newest: (a, b) => (b.applied_date ?? "9999").localeCompare(a.applied_date ?? "9999") || (b.applied_time ?? "").localeCompare(a.applied_time ?? ""),
      oldest: (a, b) => (a.applied_date ?? "9999").localeCompare(b.applied_date ?? "9999"),
      company: (a, b) => a.company.localeCompare(b.company),
      priority: (a, b) => (b.priority ?? 0) - (a.priority ?? 0),
      followup: (a, b) => (a.follow_up_date ?? "9999").localeCompare(b.follow_up_date ?? "9999"),
    };
    return list.sort(by[sort]);
  }, [applications, q, status, source, jobType, sort]);

  async function changeStatus(a: Application, next: string) {
    setRowError(null);
    try {
      await updateApplication(a.id, { status: next });
    } catch (err) {
      setRowError(err instanceof Error ? err.message : String(err));
    }
  }

  const filtered = q || status !== "active" || source || jobType;

  return (
    <div>
      <PageHeader
        title="Applications"
        subtitle={`${rows.length} shown · ${applications.length} total`}
        actions={
          <>
            <Button onClick={() => exportWorkbook(applications, interviews, dailyLogs, today)} disabled={!applications.length}>
              Export Excel
            </Button>
            <Link href="/applications/from-email" className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-surface-2">
              📄 From email PDF
            </Link>
            <Link href="/applications/new" className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-medium text-white hover:bg-primary-hover">
              + Add job
            </Link>
          </>
        }
      />

      {/* Filters: one row above the list */}
      <div className="mb-4 flex flex-wrap gap-2">
        <input
          type="search"
          placeholder="Search company, role, skills, notes…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="h-9 min-w-0 flex-1 basis-60 rounded-lg border border-line bg-surface px-3 text-sm"
          aria-label="Search"
        />
        <select className={selectCls} value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status filter">
          <option value="active">Active (not closed)</option>
          <option value="">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select className={selectCls} value={source} onChange={(e) => setSource(e.target.value)} aria-label="Source filter">
          <option value="">All sources</option>
          {SOURCES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {jobTypes.length > 0 && (
          <select className={selectCls} value={jobType} onChange={(e) => setJobType(e.target.value)} aria-label="Job type filter">
            <option value="">All job types</option>
            {jobTypes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <select className={selectCls} value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort">
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="company">Company A–Z</option>
          <option value="priority">Priority</option>
          <option value="followup">Follow-up date</option>
        </select>
        {filtered && (
          <Button
            size="sm"
            variant="ghost"
            className="h-9"
            onClick={() => {
              setQ("");
              setStatus("active");
              setSource("");
              setJobType("");
            }}
          >
            Reset
          </Button>
        )}
      </div>

      {error && <Notice tone="error">{error}</Notice>}
      {rowError && <Notice tone="error">{rowError}</Notice>}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface">
          <Empty>
            {loading ? "Loading…" : applications.length === 0 ? (
              <>
                No applications yet. <Link href="/applications/new" className="font-medium text-primary hover:underline">Add your first one</Link> or import
                your Excel file in <Link href="/settings" className="font-medium text-primary hover:underline">Settings</Link>.
              </>
            ) : (
              "Nothing matches these filters."
            )}
          </Empty>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs font-medium text-ink-2">
                  <th className="px-4 py-2.5">Applied</th>
                  <th className="px-4 py-2.5">Company & position</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Source</th>
                  <th className="px-4 py-2.5">Location</th>
                  <th className="px-4 py-2.5">CV</th>
                  <th className="px-4 py-2.5">Follow-up</th>
                  <th className="px-4 py-2.5">Priority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((a) => {
                  const age = a.applied_date ? daysBetween(a.applied_date, today) : null;
                  const due = a.follow_up_date && a.follow_up_date <= today && !CLOSED_STATUSES.has(a.status);
                  return (
                    <tr key={a.id} className="hover:bg-surface-2">
                      <td className="tabular whitespace-nowrap px-4 py-2.5">
                        {a.applied_date ? formatDate(a.applied_date) : <span className="text-ink-2">–</span>}
                        {age !== null && <div className="text-xs text-ink-2">{age === 0 ? "today" : `${age}d ago`}</div>}
                      </td>
                      <td className="px-4 py-2.5">
                        <Link href={`/applications/${a.id}`} className="font-medium text-ink hover:text-primary hover:underline">
                          {a.company}
                        </Link>
                        <div className="text-xs text-ink-2">{a.position}</div>
                      </td>
                      <td className="px-4 py-2.5">
                        <select
                          value={a.status}
                          onChange={(e) => changeStatus(a, e.target.value)}
                          className="h-8 rounded-md border border-transparent bg-transparent pr-1 text-xs hover:border-line"
                          aria-label={`Status for ${a.company}`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s}>{s}</option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-2.5 text-ink-2">{a.source}</td>
                      <td className="px-4 py-2.5 text-ink-2">
                        {[a.location, a.work_mode].filter(Boolean).join(" · ")}
                      </td>
                      <td className="px-4 py-2.5 text-ink-2">{a.cv_version}</td>
                      <td className={cx("tabular whitespace-nowrap px-4 py-2.5", due ? "font-medium text-bad" : "text-ink-2")}>
                        {a.follow_up_date ? (due ? `⚠ ${formatShortDate(a.follow_up_date)}` : formatShortDate(a.follow_up_date)) : ""}
                      </td>
                      <td className="px-4 py-2.5">
                        <Stars value={a.priority} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Phone cards */}
          <ul className="flex flex-col gap-2 md:hidden">
            {rows.map((a) => {
              const due = a.follow_up_date && a.follow_up_date <= today && !CLOSED_STATUSES.has(a.status);
              return (
                <li key={a.id}>
                  <Link href={`/applications/${a.id}`} className="block rounded-xl border border-line bg-surface p-3 active:bg-surface-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{a.company}</div>
                        <div className="truncate text-sm text-ink-2">{a.position}</div>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-ink-2">
                      {a.applied_date && <span>{formatDate(a.applied_date)}</span>}
                      {a.source && <span>{a.source}</span>}
                      {a.location && <span>{a.location}</span>}
                      {due && <span className="font-medium text-bad">⚠ Follow up</span>}
                      <Stars value={a.priority} />
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
