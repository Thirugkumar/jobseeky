"use client";

import { useState } from "react";
import Link from "next/link";
import { useData } from "./DataProvider";
import { cx } from "./ui";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
        } catch {
          // Older browsers: fall back to a hidden textarea
          const ta = document.createElement("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className={cx(
        "inline-flex h-8 shrink-0 items-center rounded-lg border px-3 text-xs font-medium transition-colors",
        copied ? "border-green-600 text-ok" : "border-line text-ink hover:bg-surface-2",
      )}
      aria-label={`Copy ${label}`}
    >
      {copied ? "✓ Copied" : "Copy"}
    </button>
  );
}

const pretty = (url: string) => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

/** Your links with one-click copy, for pasting into job application forms. Portfolio first (primary). */
export function MyLinks({ compact = false }: { compact?: boolean }) {
  const { settings } = useData();
  const links = [
    { label: "Portfolio", url: settings.portfolio_url, primary: true },
    { label: "LinkedIn", url: settings.linkedin_url, primary: false },
    { label: "GitHub", url: settings.github_url, primary: false },
  ].filter((l): l is { label: string; url: string; primary: boolean } => Boolean(l.url));

  if (!links.length) return null;
  const all = links.map((l) => `${l.label}: ${l.url}`).join("\n");

  return (
    <section className={cx("rounded-xl border border-line bg-surface", compact ? "p-3" : "p-4")}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">My links</h2>
        <div className="flex items-center gap-2">
          {links.length > 1 && <CopyButton text={all} label="all links" />}
          <Link href="/settings" className="text-xs text-primary-ink hover:underline">
            Edit
          </Link>
        </div>
      </div>
      <ul className="grid grid-cols-[max-content_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2">
        {links.map((l) => (
          <li key={l.label} className="contents">
            <span className="flex items-center gap-1.5 whitespace-nowrap text-xs text-ink-2">
              {l.label}
              {l.primary && <span className="rounded bg-primary px-1 py-px text-[10px] font-semibold text-on-primary">Primary</span>}
            </span>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className={cx("min-w-0 truncate text-sm hover:underline", l.primary ? "font-medium text-primary-ink" : "text-ink")}>
              {pretty(l.url)}
            </a>
            <CopyButton text={l.url} label={l.label} />
          </li>
        ))}
      </ul>
    </section>
  );
}
