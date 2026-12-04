"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useData } from "./DataProvider";
import { closingSoon, followUpsDue, upcomingInterviews } from "@/lib/stats";
import { addDays, formatTime, relativeDays } from "@/lib/dates";
import { currentSubscription } from "@/lib/pushClient";
import { cx } from "./ui";

type Item = { key: string; icon: string; title: string; detail: string; href: string; urgent: boolean };

/** Bell in the top bar: things that need you today, plus a link to notification settings. */
export function NotificationBell() {
  const { applications, interviews, today } = useData();
  const [open, setOpen] = useState(false);
  const [pushOn, setPushOn] = useState<boolean | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const tomorrow = addDays(today, 1);
    const ivs = upcomingInterviews(interviews, today)
      .filter((i) => i.interview_date! <= tomorrow && (i.result === "Pending" || i.result === "Rescheduled"))
      .map((i) => ({
        key: `iv-${i.id}`,
        icon: "🗓",
        title: `${i.round ?? "Interview"} – ${i.company}`,
        detail: `${i.interview_date === today ? "Today" : "Tomorrow"}${i.interview_time ? ` at ${formatTime(i.interview_time)}` : ""}`,
        href: i.application_id ? `/applications/${i.application_id}` : "/interviews",
        urgent: i.interview_date === today,
      }));
    const follow = followUpsDue(applications, today).map((a) => ({
      key: `fu-${a.id}`,
      icon: "📨",
      title: `Follow up: ${a.company}`,
      detail: `Due ${relativeDays(a.follow_up_date!, today)}`,
      href: `/applications/${a.id}`,
      urgent: a.follow_up_date! < today,
    }));
    const closing = closingSoon(applications, today, 1).map((a) => ({
      key: `cl-${a.id}`,
      icon: "⏰",
      title: `Apply: ${a.company}`,
      detail: `Closes ${relativeDays(a.closing_date!, today)}`,
      href: `/applications/${a.id}`,
      urgent: a.closing_date === today,
    }));
    return [...ivs, ...follow, ...closing];
  }, [applications, interviews, today]);

  // Close when clicking outside or pressing Escape
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // Is push turned on for this device? (checked when the panel opens)
  useEffect(() => {
    if (!open) return;
    currentSubscription()
      .then((s) => setPushOn(Boolean(s)))
      .catch(() => setPushOn(false));
  }, [open]);

  const count = items.length;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={count ? `Notifications: ${count} need attention` : "Notifications"}
        aria-expanded={open}
        className="relative flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M18 8a6 6 0 10-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 01-3.46 0" />
        </svg>
        {count > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-semibold leading-none text-white ring-2 ring-surface">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-surface shadow-xl">
          <div className="border-b border-line px-4 py-3 text-sm font-semibold">Needs your attention</div>
          {count === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-ink-2">All clear for today 🎉</p>
          ) : (
            <ul className="max-h-80 divide-y divide-line overflow-y-auto">
              {items.map((it) => (
                <li key={it.key}>
                  <Link href={it.href} onClick={() => setOpen(false)} className="flex gap-3 px-4 py-2.5 hover:bg-surface-2">
                    <span aria-hidden>{it.icon}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">{it.title}</span>
                      <span className={cx("block text-xs", it.urgent ? "font-medium text-bad" : "text-ink-2")}>{it.detail}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href="/settings#notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-between border-t border-line px-4 py-2.5 text-xs hover:bg-surface-2"
          >
            <span className="text-ink-2">
              Push notifications on this device:{" "}
              <strong className={pushOn ? "text-ok" : "text-ink"}>{pushOn === null ? "…" : pushOn ? "On" : "Off"}</strong>
            </span>
            <span className="font-medium text-primary-ink">Settings →</span>
          </Link>
        </div>
      )}
    </div>
  );
}
