"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useData } from "@/components/DataProvider";
import { Button, ComboInput, Field, Notice, PageHeader, Select, TextArea, TextInput, cx } from "@/components/ui";
import { CV_VERSIONS, JOB_TYPES, SOURCES, STATUSES, emptyApplication, type Application, type ApplicationInput } from "@/lib/types";
import { parseApplicationEmail } from "@/lib/emailParser";
import { readPdf } from "@/lib/pdfText";

type Draft = {
  key: string;
  label: string; // file name, or "Pasted text"
  input: ApplicationInput;
  found: string[];
  notes: string[];
  include: boolean;
  dateGuessed: boolean;
};

const norm = (s: string | null | undefined) => (s ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");

function findDuplicate(d: ApplicationInput, apps: Application[]): Application | undefined {
  return apps.find(
    (a) =>
      (d.job_link && a.job_link && a.job_link === d.job_link) ||
      (norm(a.company) === norm(d.company) && norm(a.company) !== "" && norm(a.position) === norm(d.position)),
  );
}

let counter = 0;

export default function FromEmailPage() {
  const { applications, today, saveApplication } = useData();
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [reading, setReading] = useState(false);
  const [pasted, setPasted] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: React.ReactNode } | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const cvOptions = useMemo(
    () => [...new Set([...CV_VERSIONS, ...(applications.map((a) => a.cv_version).filter(Boolean) as string[])])],
    [applications],
  );

  function makeDraft(label: string, text: string, links: string[]): Draft {
    const parsed = parseApplicationEmail(text, links);
    const input: ApplicationInput = { ...emptyApplication(today, ""), applied_time: null, ...parsed.fields };
    const dateGuessed = !parsed.fields.applied_date;
    if (dateGuessed) input.applied_date = today;
    return { key: `d${++counter}`, label, input, found: parsed.found, notes: parsed.notes, include: true, dateGuessed };
  }

  function addDrafts(newOnes: Draft[]) {
    setDrafts((prev) => {
      const all = [...prev];
      for (const d of newOnes) {
        // Skip if the same job is already in the review list (e.g. same PDF chosen twice)
        const dupInList = all.find(
          (x) => (d.input.job_link && x.input.job_link === d.input.job_link) || (norm(x.input.company) === norm(d.input.company) && norm(x.input.position) === norm(d.input.position) && norm(d.input.company)),
        );
        if (dupInList) continue;
        all.push({ ...d, include: !findDuplicate(d.input, applications) });
      }
      return all;
    });
  }

  async function onFiles(files: FileList | File[] | null) {
    if (!files) return;
    const list = [...files].filter((f) => f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf"));
    if (!list.length) {
      setMsg({ tone: "error", text: "Please choose PDF files." });
      return;
    }
    setReading(true);
    setMsg(null);
    const ok: Draft[] = [];
    const failed: string[] = [];
    for (const f of list) {
      try {
        const { text, links } = await readPdf(f);
        if (!text.trim()) throw new Error("no text");
        ok.push(makeDraft(f.name, text, links));
      } catch {
        failed.push(f.name);
      }
    }
    addDrafts(ok);
    setReading(false);
    if (fileRef.current) fileRef.current.value = "";
    if (failed.length) {
      setMsg({ tone: "error", text: `Could not read: ${failed.join(", ")}. If it is a scanned image, paste the email text instead.` });
    }
  }

  function onPaste() {
    if (!pasted.trim()) return;
    addDrafts([makeDraft("Pasted text", pasted, [])]);
    setPasted("");
  }

  const update = (key: string, patch: Partial<ApplicationInput>) =>
    setDrafts((ds) => ds.map((d) => (d.key === key ? { ...d, input: { ...d.input, ...patch } } : d)));

  const included = drafts.filter((d) => d.include);
  const invalid = included.filter((d) => !d.input.company.trim() || !d.input.position.trim());

  async function saveAll() {
    setSaving(true);
    setMsg(null);
    const saved: Application[] = [];
    const savedKeys = new Set<string>();
    const errors: string[] = [];
    for (const d of included) {
      try {
        saved.push(await saveApplication({ ...d.input, company: d.input.company.trim(), position: d.input.position.trim() }));
        savedKeys.add(d.key);
      } catch (err) {
        errors.push(`${d.input.company || d.label}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    // Saved ones leave the review list; failed ones stay so you can try again.
    setDrafts((ds) => ds.filter((d) => !savedKeys.has(d.key)));
    setSaving(false);
    setMsg(
      errors.length
        ? { tone: "error", text: `Saved ${saved.length}. Problems: ${errors.join("; ")}` }
        : {
            tone: "ok",
            text: (
              <>
                Saved {saved.length} application{saved.length === 1 ? "" : "s"}:{" "}
                {saved.map((a, i) => (
                  <span key={a.id}>
                    {i > 0 && ", "}
                    <Link href={`/applications/${a.id}`} className="font-medium underline">
                      {a.company}
                    </Link>
                  </span>
                ))}
              </>
            ),
          },
    );
  }

  return (
    <div className="mx-auto max-w-4xl">
      <Link href="/applications" className="text-sm text-ink-2 hover:text-ink">
        ← Applications
      </Link>
      <PageHeader
        title="Add from email"
        subtitle="Upload the confirmation emails you get after applying. The app reads them and fills in the details. You check, then save."
      />

      <details className="mb-4 rounded-xl border border-line bg-surface text-sm">
        <summary className="cursor-pointer px-4 py-3 font-medium">How to save a Gmail email as PDF</summary>
        <ol className="list-decimal space-y-1 border-t border-line px-8 py-3 text-ink-2">
          <li>Open the email (for example “Copy of your job application to … via ITPro.lk”).</li>
          <li>
            Click the <strong>⋮</strong> (More) button at the top right of the email → <strong>Print</strong>.
          </li>
          <li>
            Set the printer to <strong>Save as PDF</strong> → <strong>Save</strong>.
          </li>
          <li>Upload one or many PDFs below. Nothing is sent anywhere: the PDF is read inside your browser.</li>
        </ol>
      </details>

      {/* Drop zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          onFiles(e.dataTransfer.files);
        }}
        className={cx(
          "flex flex-col items-center justify-center gap-3 rounded-xl border-2 border-dashed p-8 text-center transition-colors",
          dragOver ? "border-primary bg-surface-2" : "border-line bg-surface",
        )}
      >
        <p className="text-sm text-ink-2">Drag & drop email PDFs here, or</p>
        <input ref={fileRef} type="file" accept="application/pdf,.pdf" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
        <Button variant="primary" onClick={() => fileRef.current?.click()} disabled={reading}>
          {reading ? "Reading…" : "📄 Choose PDF files"}
        </Button>
        <p className="text-xs text-ink-2">Works best with ITPro, TopJobs, LinkedIn and XpressJobs emails.</p>
      </div>

      <details className="mt-3 rounded-xl border border-line bg-surface text-sm">
        <summary className="cursor-pointer px-4 py-3 font-medium">Or paste the email text</summary>
        <div className="flex flex-col gap-2 border-t border-line p-4">
          <TextArea rows={6} placeholder="Open the email, select all (Ctrl+A), copy (Ctrl+C) and paste here" value={pasted} onChange={(e) => setPasted(e.target.value)} />
          <div>
            <Button onClick={onPaste} disabled={!pasted.trim()}>
              Read text
            </Button>
          </div>
        </div>
      </details>

      {msg && (
        <div className="mt-4">
          <Notice tone={msg.tone}>{msg.text}</Notice>
        </div>
      )}

      {/* Review */}
      {drafts.length > 0 && (
        <div className="mt-6 flex flex-col gap-4">
          <h2 className="text-lg font-semibold">Check and save ({drafts.length})</h2>
          {drafts.map((d) => {
            const dup = findDuplicate(d.input, applications);
            const missing = !d.input.company.trim() || !d.input.position.trim();
            return (
              <section key={d.key} className={cx("rounded-xl border bg-surface", d.include ? "border-line" : "border-line opacity-60")}>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
                  <label className="flex min-w-0 items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-[var(--primary)]"
                      checked={d.include}
                      onChange={(e) => setDrafts((ds) => ds.map((x) => (x.key === d.key ? { ...x, include: e.target.checked } : x)))}
                    />
                    <span className="truncate">{d.label}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-ink-2">{d.found.length ? `Found: ${d.found.join(", ")}` : "Nothing found – please fill in"}</span>
                    <Button size="sm" variant="ghost" onClick={() => setDrafts((ds) => ds.filter((x) => x.key !== d.key))} aria-label="Remove">
                      ✕
                    </Button>
                  </div>
                </div>
                <div className="flex flex-col gap-3 p-4">
                  {dup && (
                    <Notice tone="error">
                      ⚠ Already in your list:{" "}
                      <Link href={`/applications/${dup.id}`} className="font-medium underline">
                        {dup.company} – {dup.position}
                      </Link>{" "}
                      ({dup.status}). Unticked so it is not added twice.
                    </Notice>
                  )}
                  {d.notes.map((n) => (
                    <Notice key={n}>ℹ {n}</Notice>
                  ))}
                  {missing && d.include && <Notice tone="error">Please fill in the company name and job position.</Notice>}
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Field label="Company name *">
                      <TextInput value={d.input.company} onChange={(e) => update(d.key, { company: e.target.value })} />
                    </Field>
                    <Field label="Job position *">
                      <TextInput value={d.input.position} onChange={(e) => update(d.key, { position: e.target.value })} />
                    </Field>
                    <Field label="Source">
                      <Select options={SOURCES} value={d.input.source ?? ""} onChange={(e) => update(d.key, { source: e.target.value || null })} />
                    </Field>
                    <Field label="Applied date" hint={d.dateGuessed ? "Not found in the email – set to today" : undefined}>
                      <TextInput type="date" value={d.input.applied_date ?? ""} onChange={(e) => update(d.key, { applied_date: e.target.value || null })} />
                    </Field>
                    <Field label="Applied time">
                      <TextInput type="time" value={d.input.applied_time?.slice(0, 5) ?? ""} onChange={(e) => update(d.key, { applied_time: e.target.value || null })} />
                    </Field>
                    <Field label="Status">
                      <Select options={STATUSES} value={d.input.status} onChange={(e) => update(d.key, { status: e.target.value || "Applied" })} />
                    </Field>
                    <Field label="Job type">
                      <ComboInput id={`jt-${d.key}`} options={JOB_TYPES} value={d.input.job_type ?? ""} onChange={(e) => update(d.key, { job_type: e.target.value || null })} />
                    </Field>
                    <Field label="CV version">
                      <ComboInput id={`cv-${d.key}`} options={cvOptions} value={d.input.cv_version ?? ""} onChange={(e) => update(d.key, { cv_version: e.target.value || null })} />
                    </Field>
                    <Field label="Applied with (your email)">
                      <TextInput type="email" value={d.input.applied_email ?? ""} onChange={(e) => update(d.key, { applied_email: e.target.value || null })} />
                    </Field>
                    <Field label="Job link" className="sm:col-span-2 lg:col-span-3">
                      <div className="flex gap-2">
                        <TextInput type="url" value={d.input.job_link ?? ""} onChange={(e) => update(d.key, { job_link: e.target.value || null })} />
                        {d.input.job_link && (
                          <a href={d.input.job_link} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 shrink-0 items-center rounded-lg border border-line px-3 text-sm hover:bg-surface-2">
                            Open ↗
                          </a>
                        )}
                      </div>
                    </Field>
                    <Field label="Remarks" className="sm:col-span-2 lg:col-span-3">
                      <TextArea rows={2} value={d.input.remarks ?? ""} onChange={(e) => update(d.key, { remarks: e.target.value || null })} />
                    </Field>
                  </div>
                </div>
              </section>
            );
          })}

          <div className="sticky bottom-[88px] z-10 -mx-4 flex flex-wrap items-center gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur md:bottom-0">
            <Button variant="primary" onClick={saveAll} disabled={saving || included.length === 0 || invalid.length > 0}>
              {saving ? "Saving…" : `Save ${included.length} application${included.length === 1 ? "" : "s"}`}
            </Button>
            <Button onClick={() => setDrafts([])} disabled={saving}>
              Clear all
            </Button>
            {invalid.length > 0 && <span className="text-sm text-bad">{invalid.length} still need a company and position.</span>}
          </div>
        </div>
      )}
    </div>
  );
}
