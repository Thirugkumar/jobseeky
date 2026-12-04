"use client";

import { useState } from "react";
import { formatShortDate, weekday } from "@/lib/dates";
import type { DayRow } from "@/lib/stats";
import { cx } from "./ui";

/** Applications per day as columns, with the daily target as a reference line. Oldest day on the left. */
export function DailyColumns({ rows, target }: { rows: DayRow[]; target: number }) {
  const days = [...rows].reverse();
  const [active, setActive] = useState<number | null>(null);
  const maxVal = Math.max(target, ...days.map((d) => d.applied), 1);
  // Clean top tick: round up to a multiple of 5 (or 2 for tiny values)
  const step = maxVal <= 6 ? 2 : 5;
  const top = Math.ceil(maxVal / step) * step;
  const ticks = Array.from({ length: Math.floor(top / step) + 1 }, (_, i) => i * step);
  const pct = (v: number) => (v / top) * 100;
  const shown = active !== null ? days[active] : null;
  const total = days.reduce((s, d) => s + d.applied, 0);
  const hit = days.filter((d) => d.applied >= target).length;

  return (
    <figure className="m-0">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm text-ink-2">
          {total} applications in the last {days.length} days · target met on {hit} day{hit === 1 ? "" : "s"}
        </span>
        <span className="tabular min-h-5 text-sm" aria-live="polite">
          {shown ? (
            <>
              <strong>{shown.applied}</strong> <span className="text-ink-2">applied · {weekday(shown.date)} {formatShortDate(shown.date)}</span>
            </>
          ) : null}
        </span>
      </figcaption>

      <div className="flex gap-2">
        {/* Y axis ticks */}
        <div className="tabular relative h-44 w-6 shrink-0 text-right text-[11px] text-ink-2">
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 translate-y-1/2 leading-none" style={{ bottom: `${pct(t)}%` }}>
              {t}
            </span>
          ))}
        </div>

        <div className="relative h-44 flex-1">
          {/* gridlines */}
          {ticks.map((t) => (
            <div key={t} className="absolute inset-x-0 h-px" style={{ bottom: `${pct(t)}%`, background: t === 0 ? "var(--axis)" : "var(--line)" }} />
          ))}
          {/* target reference line */}
          <div className="absolute inset-x-0 z-10 h-0 border-t-2 border-ink-2/60" style={{ bottom: `${pct(target)}%` }} aria-hidden>
            <span className="absolute -top-5 right-0 rounded bg-surface px-1 text-[11px] font-medium text-ink-2">Target {target}</span>
          </div>
          {/* columns */}
          <div className="absolute inset-0 flex items-end">
            {days.map((d, i) => (
              <div
                key={d.date}
                tabIndex={0}
                role="img"
                aria-label={`${weekday(d.date)} ${formatShortDate(d.date)}: ${d.applied} applied, target ${d.target}`}
                className="group relative flex h-full flex-1 items-end justify-center outline-none"
                onPointerEnter={() => setActive(i)}
                onPointerLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
              >
                <div
                  className={cx("w-[70%] max-w-6 rounded-t-[4px] transition-opacity", active !== null && active !== i && "opacity-50")}
                  style={{
                    height: d.applied ? `${pct(d.applied)}%` : 0,
                    background: "var(--series-1)",
                    marginInline: 1,
                  }}
                />
                <div className="pointer-events-none absolute inset-0 rounded-sm group-focus-visible:outline-2 group-focus-visible:outline-primary-ink" />
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* X axis: first, middle, last date */}
      <div className="tabular ml-8 mt-1.5 flex justify-between text-[11px] text-ink-2">
        <span>{formatShortDate(days[0].date)}</span>
        <span>{formatShortDate(days[Math.floor(days.length / 2)].date)}</span>
        <span>{formatShortDate(days[days.length - 1].date)}</span>
      </div>
    </figure>
  );
}

/** Horizontal bars for a breakdown. The bar shows the count; the extra column shows a rate. */
export function BarList({
  items,
  valueLabel,
  extraLabel,
  emptyText,
}: {
  items: { key: string; value: number; extra?: string; title?: string }[];
  valueLabel: string;
  extraLabel?: string;
  emptyText: string;
}) {
  const max = Math.max(1, ...items.map((i) => i.value));
  if (!items.length) return <p className="py-4 text-center text-sm text-ink-2">{emptyText}</p>;
  return (
    <table className="w-full text-sm">
      <thead className="sr-only">
        <tr>
          <th>Name</th>
          <th>{valueLabel}</th>
          {extraLabel && <th>{extraLabel}</th>}
        </tr>
      </thead>
      <tbody>
        {items.map((it) => (
          <tr key={it.key} title={it.title}>
            <td className="w-[38%] max-w-0 truncate py-1.5 pr-3 text-ink">{it.key}</td>
            <td className="py-1.5">
              <div className="flex items-center gap-2">
                <div className="h-3 rounded-r-[4px]" style={{ width: `${(it.value / max) * 100}%`, minWidth: it.value ? 3 : 0, background: "var(--series-1)" }} />
                <span className="tabular text-xs font-medium text-ink">{it.value}</span>
              </div>
            </td>
            {extraLabel && <td className="tabular w-16 py-1.5 text-right text-xs text-ink-2">{it.extra}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
