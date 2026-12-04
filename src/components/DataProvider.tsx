"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { PostgrestError, User } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { todayStr } from "@/lib/dates";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  type Application,
  type ApplicationInput,
  type DailyLog,
  type Interview,
  type InterviewInput,
  type Settings,
} from "@/lib/types";
import { appKey, normalizeText, type ImportResult } from "@/lib/excel";

type DataContext = {
  user: User;
  today: string;
  applications: Application[];
  interviews: Interview[];
  dailyLogs: DailyLog[];
  settings: Settings;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  saveApplication: (input: ApplicationInput, id?: string) => Promise<Application>;
  updateApplication: (id: string, patch: Partial<ApplicationInput>) => Promise<void>;
  deleteApplication: (id: string) => Promise<void>;
  saveInterview: (input: InterviewInput, id?: string) => Promise<Interview>;
  deleteInterview: (id: string) => Promise<void>;
  saveDailyLog: (date: string, patch: { follow_ups_done?: number; notes?: string | null }) => Promise<void>;
  markFollowUpDone: (app: Application, nextFollowUp: string | null) => Promise<void>;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  importData: (data: ImportResult) => Promise<string>;
  signOut: () => Promise<void>;
};

const Ctx = createContext<DataContext | null>(null);

export function useData(): DataContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useData must be used inside <DataProvider>");
  return ctx;
}

function check<T>(res: { data: T; error: PostgrestError | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

/** Supabase returns at most 1000 rows per request, so page through everything. */
async function fetchAll<T>(table: string, order: string): Promise<T[]> {
  const pageSize = 1000;
  const out: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const rows = check(
      await supabase()
        .from(table)
        .select("*")
        .order(order, { ascending: false, nullsFirst: false })
        .order("id") // stable paging
        .range(from, from + pageSize - 1),
    ) as T[];
    out.push(...rows);
    if (rows.length < pageSize) return out;
  }
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center p-6 text-center text-sm text-ink-2">{children}</div>;
}

export function DataProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [today, setToday] = useState("");
  const [applications, setApplications] = useState<Application[]>([]);
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ---- Auth ----
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = supabase();
    sb.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setAuthChecked(true);
      if (!data.session) router.replace("/login");
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session) router.replace("/login");
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  // ---- "Today" (refresh when the tab becomes visible again, e.g. next morning) ----
  useEffect(() => {
    const update = () => setToday(todayStr());
    update();
    const onVisible = () => document.visibilityState === "visible" && update();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [apps, ivs, logs, settingsRows] = await Promise.all([
        fetchAll<Application>("applications", "applied_date"),
        fetchAll<Interview>("interviews", "interview_date"),
        fetchAll<DailyLog>("daily_logs", "log_date"),
        supabase().from("settings").select("*").limit(1),
      ]);
      setApplications(apps);
      setInterviews(ivs);
      setDailyLogs(logs);
      const s = check(settingsRows) as Partial<Settings>[];
      setSettings(normalizeSettings(s[0]));
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(
        /relation .* does not exist|Could not find the table/i.test(msg)
          ? "The database tables are missing. Run supabase/schema.sql in the Supabase SQL Editor (see README)."
          : msg,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Load data once signed in. reload() sets state after awaiting the network, which is the intended sync.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) reload();
  }, [user, reload]);

  // ---- Mutations ----
  const saveApplication = useCallback(
    async (input: ApplicationInput, id?: string) => {
      const sb = supabase();
      const row = id
        ? check(await sb.from("applications").update(input).eq("id", id).select().single())
        : check(await sb.from("applications").insert({ ...input, user_id: user!.id }).select().single());
      const app = row as Application;
      setApplications((prev) => (id ? prev.map((a) => (a.id === id ? app : a)) : [app, ...prev]));
      return app;
    },
    [user],
  );

  const updateApplication = useCallback(async (id: string, patch: Partial<ApplicationInput>) => {
    const row = check(await supabase().from("applications").update(patch).eq("id", id).select().single()) as Application;
    setApplications((prev) => prev.map((a) => (a.id === id ? row : a)));
  }, []);

  const deleteApplication = useCallback(async (id: string) => {
    check(await supabase().from("applications").delete().eq("id", id));
    setApplications((prev) => prev.filter((a) => a.id !== id));
    setInterviews((prev) => prev.map((i) => (i.application_id === id ? { ...i, application_id: null } : i)));
  }, []);

  const saveInterview = useCallback(
    async (input: InterviewInput, id?: string) => {
      const sb = supabase();
      const row = id
        ? check(await sb.from("interviews").update(input).eq("id", id).select().single())
        : check(await sb.from("interviews").insert({ ...input, user_id: user!.id }).select().single());
      const iv = row as Interview;
      setInterviews((prev) => (id ? prev.map((i) => (i.id === id ? iv : i)) : [iv, ...prev]));
      return iv;
    },
    [user],
  );

  const deleteInterview = useCallback(async (id: string) => {
    check(await supabase().from("interviews").delete().eq("id", id));
    setInterviews((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const saveDailyLog = useCallback(
    async (date: string, patch: { follow_ups_done?: number; notes?: string | null }) => {
      const existing = dailyLogs.find((l) => l.log_date === date);
      const payload = {
        user_id: user!.id,
        log_date: date,
        follow_ups_done: patch.follow_ups_done ?? existing?.follow_ups_done ?? 0,
        notes: patch.notes !== undefined ? patch.notes : (existing?.notes ?? null),
      };
      const row = check(
        await supabase().from("daily_logs").upsert(payload, { onConflict: "user_id,log_date" }).select().single(),
      ) as DailyLog;
      setDailyLogs((prev) => [row, ...prev.filter((l) => l.log_date !== date)]);
    },
    [dailyLogs, user],
  );

  const markFollowUpDone = useCallback(
    async (app: Application, nextFollowUp: string | null) => {
      await updateApplication(app.id, { follow_up_date: nextFollowUp });
      const existing = dailyLogs.find((l) => l.log_date === today);
      await saveDailyLog(today, { follow_ups_done: (existing?.follow_ups_done ?? 0) + 1 });
    },
    [dailyLogs, saveDailyLog, today, updateApplication],
  );

  const saveSettings = useCallback(
    async (patch: Partial<Settings>) => {
      // Only send the changed fields, so older databases without the link columns still save the goals.
      const res = await supabase()
        .from("settings")
        .upsert({ user_id: user!.id, ...patch }, { onConflict: "user_id" });
      if (res.error && /portfolio_url|linkedin_url|github_url/.test(res.error.message)) {
        throw new Error("Your database needs the new link columns. Run the “My links” SQL from the README in the Supabase SQL Editor, then try again.");
      }
      check(res);
      setSettings(normalizeSettings({ ...settings, ...patch }));
    },
    [settings, user],
  );

  const importData = useCallback(
    async (data: ImportResult) => {
      const sb = supabase();
      const existingKeys = new Set(applications.map(appKey));
      const newApps = data.applications.filter((a) => {
        const k = appKey(a);
        if (existingKeys.has(k)) return false;
        existingKeys.add(k);
        return true;
      });
      let inserted: Application[] = [];
      for (let i = 0; i < newApps.length; i += 500) {
        const chunk = newApps.slice(i, i + 500).map((a) => ({ ...a, user_id: user!.id }));
        inserted = inserted.concat(check(await sb.from("applications").insert(chunk).select()) as Application[]);
      }

      // Link interviews to applications by company name.
      const allApps = [...inserted, ...applications];
      const existingIv = new Set(interviews.map((i) => `${normalizeText(i.company)}|${i.interview_date}|${i.round}`));
      const newIvs = data.interviews
        .filter((i) => !existingIv.has(`${i._matchKey}|${i.interview_date}|${i.round}`))
        .map(({ _matchKey, ...iv }) => {
          const match = allApps.filter((a) => normalizeText(a.company) === _matchKey);
          return { ...iv, application_id: match.length >= 1 ? match[0].id : null, user_id: user!.id };
        });
      let insertedIvs: Interview[] = [];
      if (newIvs.length) insertedIvs = check(await sb.from("interviews").insert(newIvs).select()) as Interview[];

      if (data.dailyLogs.length) {
        const logs = data.dailyLogs.map((l) => ({ ...l, user_id: user!.id }));
        check(await sb.from("daily_logs").upsert(logs, { onConflict: "user_id,log_date" }));
      }

      await reload();
      const skipped = data.applications.length - newApps.length;
      return [
        `${inserted.length} application${inserted.length === 1 ? "" : "s"} imported`,
        skipped ? `${skipped} skipped (already in the app)` : "",
        insertedIvs.length ? `${insertedIvs.length} interview${insertedIvs.length === 1 ? "" : "s"} imported` : "",
        data.dailyLogs.length ? `${data.dailyLogs.length} daily notes imported` : "",
      ]
        .filter(Boolean)
        .join(", ");
    },
    [applications, interviews, reload, user],
  );

  const signOut = useCallback(async () => {
    await supabase().auth.signOut();
    router.replace("/login");
  }, [router]);

  const value = useMemo<DataContext | null>(
    () =>
      user && today
        ? {
            user,
            today,
            applications,
            interviews,
            dailyLogs,
            settings,
            loading,
            error,
            reload,
            saveApplication,
            updateApplication,
            deleteApplication,
            saveInterview,
            deleteInterview,
            saveDailyLog,
            markFollowUpDone,
            saveSettings,
            importData,
            signOut,
          }
        : null,
    [
      user,
      today,
      applications,
      interviews,
      dailyLogs,
      settings,
      loading,
      error,
      reload,
      saveApplication,
      updateApplication,
      deleteApplication,
      saveInterview,
      deleteInterview,
      saveDailyLog,
      markFollowUpDone,
      saveSettings,
      importData,
      signOut,
    ],
  );

  if (!isSupabaseConfigured) return <SetupNeeded />;
  if (!authChecked || !value) return <Centered>Loading…</Centered>;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function SetupNeeded() {
  return (
    <div className="mx-auto max-w-lg p-6 pt-16">
      <h1 className="text-xl font-semibold">Almost ready</h1>
      <p className="mt-3 text-sm text-ink-2">
        The app is not connected to a database yet. Add these two environment variables (in <code>.env.local</code> on
        your computer, and in Vercel → Project → Settings → Environment Variables), then restart or redeploy:
      </p>
      <pre className="mt-4 overflow-x-auto rounded-lg border border-line bg-surface p-3 text-xs">
        {`NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...`}
      </pre>
      <p className="mt-3 text-sm text-ink-2">Step-by-step instructions are in the project&apos;s README.md.</p>
    </div>
  );
}
