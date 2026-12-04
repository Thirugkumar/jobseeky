"use client";

import { useRef, useState } from "react";
import { useData } from "@/components/DataProvider";
import { Button, Card, Field, Notice, PageHeader, TextInput } from "@/components/ui";
import { exportWorkbook, parseWorkbook, type ImportResult } from "@/lib/excel";
import { PORTFOLIO_URL } from "@/lib/site";
import { NotificationsCard } from "@/components/NotificationsCard";

type Msg = { tone: "ok" | "error"; text: string } | null;

/** Keyed by the saved values, so it refreshes once settings finish loading. */
function GoalsForm({ onMessage }: { onMessage: (m: Msg) => void }) {
  const { settings, saveSettings } = useData();
  const [target, setTarget] = useState(String(settings.daily_target));
  const [staleDays, setStaleDays] = useState(String(settings.stale_days));

  async function saveGoals(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveSettings({
        daily_target: Math.max(0, Math.round(Number(target) || 0)),
        stale_days: Math.max(1, Math.round(Number(staleDays) || 14)),
      });
      onMessage({ tone: "ok", text: "Settings saved." });
    } catch (err) {
      onMessage({ tone: "error", text: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <form onSubmit={saveGoals} className="grid gap-4 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <Field label="Daily target" hint="Applications per day">
        <TextInput type="number" min={0} max={100} value={target} onChange={(e) => setTarget(e.target.value)} />
      </Field>
      <Field label="No-reply reminder after" hint="Days with status “Applied”">
        <TextInput type="number" min={1} max={120} value={staleDays} onChange={(e) => setStaleDays(e.target.value)} />
      </Field>
      <Button type="submit" variant="primary">
        Save
      </Button>
    </form>
  );
}

/** Your links for job applications. Portfolio is the primary one. */
function LinksForm({ onMessage }: { onMessage: (m: Msg) => void }) {
  const { settings, saveSettings } = useData();
  const [portfolio, setPortfolio] = useState(settings.portfolio_url ?? "");
  const [linkedin, setLinkedin] = useState(settings.linkedin_url ?? "");
  const [github, setGithub] = useState(settings.github_url ?? "");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    try {
      await saveSettings({
        portfolio_url: portfolio.trim() || null,
        linkedin_url: linkedin.trim() || null,
        github_url: github.trim() || null,
      });
      onMessage({ tone: "ok", text: "Links saved." });
    } catch (err) {
      onMessage({ tone: "error", text: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <form onSubmit={save} className="grid gap-4">
      <Field label="Portfolio (primary)" hint="Shown first, with a copy button on the dashboard and the Add job page.">
        <TextInput type="url" placeholder={PORTFOLIO_URL} value={portfolio} onChange={(e) => setPortfolio(e.target.value)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="LinkedIn">
          <TextInput type="url" placeholder="https://www.linkedin.com/in/your-name" value={linkedin} onChange={(e) => setLinkedin(e.target.value)} />
        </Field>
        <Field label="GitHub">
          <TextInput type="url" placeholder="https://github.com/your-name" value={github} onChange={(e) => setGithub(e.target.value)} />
        </Field>
      </div>
      <div>
        <Button type="submit" variant="primary">
          Save links
        </Button>
      </div>
    </form>
  );
}

export default function SettingsPage() {
  const { user, settings, applications, interviews, dailyLogs, today, importData, signOut } = useData();
  const [msg, setMsg] = useState<Msg>(null);
  const [preview, setPreview] = useState<ImportResult | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setMsg(null);
    try {
      const result = await parseWorkbook(file, today);
      setPreview(result);
    } catch (err) {
      setMsg({ tone: "error", text: `Could not read this file: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function confirmImport() {
    if (!preview) return;
    setBusy(true);
    try {
      const summary = await importData(preview);
      setMsg({ tone: "ok", text: `Import finished: ${summary}.` });
      setPreview(null);
    } catch (err) {
      setMsg({ tone: "error", text: `Import failed: ${err instanceof Error ? err.message : String(err)}` });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-4">
      <PageHeader title="Settings" subtitle={`Signed in as ${user.email}`} />

      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}

      <Card title="Goals">
        <GoalsForm key={`${settings.daily_target}-${settings.stale_days}`} onMessage={setMsg} />
      </Card>

      <NotificationsCard />

      <Card title="My links">
        <LinksForm key={`${settings.portfolio_url}|${settings.linkedin_url}|${settings.github_url}`} onMessage={setMsg} />
      </Card>

      <Card title="Import from Excel">
        <p className="mb-3 text-sm text-ink-2">
          Upload your <strong>Job_Application_Tracker.xlsx</strong> (or a file exported from this app). Rows from the “Job Applications”,
          “Interview Tracker” and “Daily Progress” sheets are added. Rows that are already here (same company, position and applied
          date) are skipped, so importing twice is safe.
        </p>
        <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
        <Button onClick={() => fileRef.current?.click()}>Choose Excel file…</Button>

        {preview && (
          <div className="mt-4 rounded-lg border border-line bg-surface-2 p-4 text-sm">
            <p className="font-medium">Ready to import:</p>
            <ul className="mt-1 list-inside list-disc text-ink-2">
              <li>{preview.applications.length} applications</li>
              <li>{preview.interviews.length} interviews</li>
              <li>{preview.dailyLogs.length} daily notes</li>
            </ul>
            {preview.warnings.map((w) => (
              <p key={w} className="mt-2 text-warn-ink">
                ⚠ {w}
              </p>
            ))}
            {preview.applications.length > 0 && (
              <p className="mt-2 text-xs text-ink-2">
                First rows: {preview.applications.slice(0, 3).map((a) => `${a.company} (${a.position || "no position"})`).join(", ")}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              <Button
                variant="primary"
                disabled={busy || preview.applications.length + preview.interviews.length + preview.dailyLogs.length === 0}
                onClick={confirmImport}
              >
                {busy ? "Importing…" : "Import"}
              </Button>
              <Button onClick={() => setPreview(null)} disabled={busy}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </Card>

      <Card title="Export / backup">
        <p className="mb-3 text-sm text-ink-2">
          Download everything as an Excel file ({applications.length} applications, {interviews.length} interviews). Good for a weekly
          backup.
        </p>
        <Button onClick={() => exportWorkbook(applications, interviews, dailyLogs, today)}>Download Excel</Button>
      </Card>

      <Card title="Account">
        <Button variant="danger" onClick={signOut}>
          Sign out
        </Button>
      </Card>
    </div>
  );
}
