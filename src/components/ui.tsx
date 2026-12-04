"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ---------------- Buttons ----------------

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
};

export function Button({ variant = "secondary", size = "md", className, ...props }: ButtonProps) {
  return (
    <button
      {...props}
      className={cx(
        "inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary-ink",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-primary text-on-primary font-semibold hover:bg-primary-hover",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-surface-2",
        variant === "ghost" && "text-ink-2 hover:bg-surface-2 hover:text-ink",
        variant === "danger" && "border border-line bg-surface text-bad hover:bg-surface-2",
        className,
      )}
    />
  );
}

// ---------------- Form fields ----------------

const inputBase =
  "w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-ink-2/70 focus:outline-2 focus:outline-primary-ink focus:-outline-offset-1";

export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("flex flex-col gap-1", className)}>
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="text-xs text-ink-2">{hint}</span>}
    </label>
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cx(inputBase, "h-10", props.className)} />;
}

export function TextArea(props: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...props} className={cx(inputBase, "py-2", props.className)} />;
}

export function Select({
  options,
  placeholder = "Select…",
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { options: readonly string[]; placeholder?: string }) {
  const value = props.value as string | undefined;
  const extra = value && !options.includes(value) ? [value] : [];
  return (
    <select {...props} className={cx(inputBase, "h-10 pr-8", props.className)}>
      <option value="">{placeholder}</option>
      {[...options, ...extra].map((o) => (
        <option key={o} value={o}>
          {o}
        </option>
      ))}
    </select>
  );
}

/** Text input with suggestions: pick from the list or type your own. */
export function ComboInput({
  id,
  options,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; options: readonly string[] }) {
  return (
    <>
      <input {...props} list={`${id}-list`} className={cx(inputBase, "h-10", props.className)} />
      <datalist id={`${id}-list`}>
        {options.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
    </>
  );
}

// ---------------- Layout pieces ----------------

export function Card({ title, action, children, className, id }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return (
    <section id={id} className={cx("scroll-mt-20 rounded-xl border border-line bg-surface", className)}>
      {(title || action) && (
        <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 className="text-sm font-semibold text-ink">{title}</h2>
          {action}
        </div>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="py-6 text-center text-sm text-ink-2">{children}</p>;
}

// ---------------- Status badge ----------------

const STATUS_TONE: Record<string, string> = {
  Interested: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  Applied: "bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-200",
  "HR Screening": "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "Technical Interview": "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "Final Interview": "bg-violet-50 text-violet-800 dark:bg-violet-950 dark:text-violet-200",
  "Offer Received": "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200",
  Selected: "bg-green-100 text-green-900 dark:bg-green-900 dark:text-green-100",
  Rejected: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
  "No Response": "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  Withdrawn: "bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400",
  // interview results
  Pending: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  Passed: "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-200",
  Failed: "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-200",
  Rescheduled: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium",
        STATUS_TONE[status] ?? "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
      )}
    >
      {status}
    </span>
  );
}

export function Stars({ value }: { value: number | null }) {
  if (!value) return null;
  return (
    <span className="text-amber-500" aria-label={`Priority ${value} of 5`} title={`Priority ${value} of 5`}>
      {"★".repeat(value)}
      <span className="text-line">{"★".repeat(5 - value)}</span>
    </span>
  );
}

// ---------------- Dialog ----------------

export function Dialog({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className="m-auto w-[min(640px,calc(100vw-1.5rem))] max-h-[calc(100dvh-2rem)] rounded-xl border border-line bg-surface p-0 text-ink shadow-xl backdrop:bg-black/40"
    >
      <div className="flex items-center justify-between border-b border-line px-5 py-3">
        <h2 className="text-base font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" onClick={onClose} aria-label="Close">
          ✕
        </Button>
      </div>
      <div className="p-5">{open && children}</div>
    </dialog>
  );
}

// ---------------- Toast-ish message ----------------

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok"; children: ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cx(
        "rounded-lg border px-3 py-2 text-sm",
        tone === "error" && "border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
        tone === "ok" && "border-green-200 bg-green-50 text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-200",
        tone === "info" && "border-line bg-surface-2 text-ink",
      )}
    >
      {children}
    </div>
  );
}
