"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { cx } from "./ui";
import { useData } from "./DataProvider";
import { addDays } from "@/lib/dates";

export const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: "M3 12l9-8 9 8M5 10v10h5v-6h4v6h5V10" },
  { href: "/applications", label: "Applications", icon: "M4 6h16M4 12h16M4 18h10" },
  { href: "/interviews", label: "Interviews", icon: "M8 7V3m8 4V3M4 11h16M5 5h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V6a1 1 0 011-1z" },
  { href: "/daily", label: "Daily", icon: "M4 20V10m6 10V4m6 16v-7m4 7H2" },
  { href: "/settings", label: "Settings", icon: "M12 15a3 3 0 100-6 3 3 0 000 6zm7.4-3a7.4 7.4 0 00-.1-1.3l2-1.6-2-3.4-2.4 1a7.6 7.6 0 00-2.2-1.3L14.4 2h-4l-.4 2.5a7.6 7.6 0 00-2.2 1.3l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 000 2.6l-2 1.6 2 3.4 2.4-1a7.6 7.6 0 002.2 1.3l.4 2.5h4l.4-2.5a7.6 7.6 0 002.2-1.3l2.4 1 2-3.4-2-1.6c.1-.4.1-.9.1-1.3z" },
];

function isActive(pathname: string | null, href: string) {
  if (!pathname) return false;
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}

/** Top links (desktop). Reads the URL, so it is rendered inside <Suspense>. */
export function TopLinks() {
  const pathname = usePathname();
  return <TopLinksView pathname={pathname} />;
}

export function TopLinksView({ pathname }: { pathname: string | null }) {
  return (
    <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
      {NAV_ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={isActive(pathname, item.href) ? "page" : undefined}
          className={cx(
            "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(pathname, item.href) ? "bg-surface-2 text-primary-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}

/** Bottom tab bar (phones): floating glass bar, the active tab rises into a bump and glows. */
export function BottomTabs() {
  const pathname = usePathname();
  const { interviews, today } = useData();
  const tomorrow = addDays(today, 1);
  const interviewSoon = interviews.some(
    (i) => i.interview_date && i.interview_date >= today && i.interview_date <= tomorrow && (i.result === "Pending" || i.result === "Rescheduled"),
  );
  return <BottomTabsView pathname={pathname} dots={interviewSoon ? ["/interviews"] : []} />;
}

const BAR_H = 64; // bar height
const RADIUS = 26; // corner radius
const BUMP_H = 15; // how high the active tab rises
const BUMP_HALF = 38; // half width of the bump

/** Outline of the bar with a bump above the active tab. At the end tabs the bump flows into the rounded corner. */
function barPath(w: number, cx: number | null): string {
  const h = BAR_H;
  const r = RADIUS;
  const bh = BUMP_H;
  const arc = (x: number, y: number) => ` A${r},${r} 0 0 1 ${x},${y}`;
  const leftEdge = cx !== null && cx - BUMP_HALF < r;
  const rightEdge = cx !== null && cx + BUMP_HALF > w - r;

  let d: string;
  // left corner and the rising half of the bump
  if (cx === null) d = `M${r},0`;
  else if (leftEdge) d = `M0,${r} C0,${-bh * 0.35} ${cx * 0.45},${-bh} ${cx},${-bh}`;
  else {
    const L = cx - BUMP_HALF;
    d = `M${r},0 L${L},0 C${L + 0.45 * BUMP_HALF},0 ${cx - 0.5 * BUMP_HALF},${-bh} ${cx},${-bh}`;
  }
  // falling half of the bump and the right corner
  if (cx !== null && rightEdge) d += ` C${cx + 0.55 * (w - cx)},${-bh} ${w},${-bh * 0.35} ${w},${r}`;
  else {
    if (cx !== null) {
      const R = cx + BUMP_HALF;
      d += ` C${cx + 0.5 * BUMP_HALF},${-bh} ${R - 0.45 * BUMP_HALF},0 ${R},0`;
    }
    d += ` L${w - r},0` + arc(w, r);
  }
  // right side, bottom, left side
  d += ` L${w},${h - r}` + arc(w - r, h) + ` L${r},${h}` + arc(0, h - r);
  d += leftEdge ? " Z" : ` L0,${r}` + arc(r, 0) + " Z";
  return d;
}

export function BottomTabsView({ pathname, dots = [] }: { pathname: string | null; dots?: string[] }) {
  const ref = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const activeIndex = NAV_ITEMS.findIndex((item) => isActive(pathname, item.href));
  const slot = 100 / NAV_ITEMS.length; // % width of one tab
  const bumpX = activeIndex >= 0 && width ? (activeIndex + 0.5) * (width / NAV_ITEMS.length) : null;
  const d = width ? barPath(width, bumpX) : "";

  return (
    <nav
      ref={ref}
      aria-label="Main"
      className="fixed inset-x-3 z-30 md:hidden"
      style={{ bottom: "max(12px, env(safe-area-inset-bottom))", height: BAR_H }}
    >
      {/* bar shape (with the bump) */}
      {width > 0 ? (
        <svg
          aria-hidden
          className="pointer-events-none absolute left-0 overflow-visible"
          width={width}
          height={BAR_H + BUMP_H}
          style={{ top: -BUMP_H, filter: "drop-shadow(0 10px 24px rgba(0,0,0,0.28))" }}
        >
          <path
            transform={`translate(0 ${BUMP_H})`}
            d={d}
            style={{ d: `path("${d}")`, transition: "d 300ms ease-out" } as React.CSSProperties}
            fill="var(--nav-bg)"
            stroke="var(--nav-border)"
            strokeWidth="1"
          />
        </svg>
      ) : (
        <div className="absolute inset-0 rounded-[26px] border" style={{ background: "var(--nav-bg)", borderColor: "var(--nav-border)" }} />
      )}

      {/* soft glowing line along the bottom edge, brighter under the active tab */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-7 -bottom-px h-[2px] rounded-full"
        style={{ background: "linear-gradient(90deg, transparent, var(--glow), transparent)", opacity: 0.5 }}
      />
      {activeIndex >= 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-px h-[2px] w-12 rounded-full transition-[left] duration-300 ease-out motion-reduce:transition-none"
          style={{ left: `calc(${(activeIndex + 0.5) * slot}% - 24px)`, background: "var(--glow)", boxShadow: "0 0 10px 1px var(--glow)" }}
        />
      )}

      <div className="relative grid h-full grid-cols-5">
        {NAV_ITEMS.map((item) => {
          const active = isActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className="relative flex flex-col items-center justify-center gap-0.5 outline-none focus-visible:rounded-2xl focus-visible:ring-2 focus-visible:ring-[var(--glow)]"
            >
              <span
                className={cx("relative transition-transform duration-300 ease-out motion-reduce:transition-none", active && "-translate-y-3")}
                style={active ? { color: "var(--glow)", filter: "drop-shadow(0 0 6px var(--glow))" } : { color: "var(--nav-ink)" }}
              >
                <Icon d={item.icon} />
                {dots.includes(item.href) && (
                  <span className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-[var(--nav-bg)]" aria-label="needs attention" />
                )}
              </span>
              <span
                className={cx("text-[11px] leading-none transition-colors", active ? "-mt-2 font-semibold" : "font-medium")}
                style={{ color: active ? "var(--glow-ink)" : "var(--nav-ink)" }}
              >
                {item.label}
              </span>
              {active && (
                <span aria-hidden className="absolute bottom-1.5 h-1 w-1 rounded-full" style={{ background: "var(--glow)", boxShadow: "0 0 6px var(--glow)" }} />
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
