// Scheduled job. Vercel Cron calls it once a day (see vercel.json); an outside pinger such as
// cron-job.org may call it more often (every 15 minutes) for "interview starts soon" reminders.
//
// Every run:
//  1. touches the database, so the free Supabase project never pauses for inactivity
//  2. sends each user's morning summary once per day (from about 6 AM in their time zone)
//  3. sends a reminder for interviews starting within the next 90 minutes
//
// Protected by CRON_SECRET: "Authorization: Bearer <CRON_SECRET>" (Vercel sends this) or "?key=<CRON_SECRET>".

import { connection, type NextRequest } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { pushConfigured, sendPush, type PushPayload, type SubscriptionRow } from "@/lib/server/push";
import { addDaysStr, formatTime12, localNow, timeToMinutes } from "@/lib/server/localTime";

const CLOSED = ["Selected", "Rejected", "No Response", "Withdrawn"];
const ACTIVE_RESULTS = ["Pending", "Rescheduled"];

type SettingsRow = {
  user_id: string;
  daily_target?: number;
  timezone?: string;
  notify_daily?: boolean;
  notify_interviews?: boolean;
  last_digest_date?: string | null;
};

type InterviewRow = {
  id: string;
  company: string;
  round: string | null;
  mode: string | null;
  interview_date: string;
  interview_time: string | null;
  result: string;
  reminder_sent_at?: string | null;
};

function admin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_SECRET_KEY is not set in the environment variables.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function authorized(req: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return req.headers.get("authorization") === `Bearer ${secret}` || req.nextUrl.searchParams.get("key") === secret;
}

const describe = (iv: InterviewRow) => `${iv.round ?? "Interview"} – ${iv.company}${iv.mode ? ` (${iv.mode})` : ""}`;

async function buildDigest(db: SupabaseClient, userId: string, s: SettingsRow, today: string): Promise<PushPayload> {
  const tomorrow = addDaysStr(today, 1);
  const yesterday = addDaysStr(today, -1);

  const [ivRes, followRes, closingRes, yRes] = await Promise.all([
    db.from("interviews").select("*").eq("user_id", userId).in("interview_date", [today, tomorrow]).in("result", ACTIVE_RESULTS),
    db.from("applications").select("company").eq("user_id", userId).lte("follow_up_date", today).not("status", "in", `(${CLOSED.map((c) => `"${c}"`).join(",")})`),
    db.from("applications").select("company, closing_date").eq("user_id", userId).eq("status", "Interested").gte("closing_date", today).lte("closing_date", tomorrow),
    db.from("applications").select("id", { count: "exact", head: true }).eq("user_id", userId).eq("applied_date", yesterday).neq("status", "Interested"),
  ]);

  const interviews = ((ivRes.data ?? []) as InterviewRow[]).sort((a, b) =>
    (a.interview_date + (a.interview_time ?? "")).localeCompare(b.interview_date + (b.interview_time ?? "")),
  );
  const lines: string[] = [];
  for (const iv of interviews) {
    const when = iv.interview_date === today ? "Today" : "Tomorrow";
    lines.push(`🗓 ${when}${iv.interview_time ? ` ${formatTime12(iv.interview_time)}` : ""}: ${describe(iv)}`);
  }
  const follow = (followRes.data ?? []) as { company: string }[];
  if (follow.length) {
    lines.push(`📨 ${follow.length} follow-up${follow.length === 1 ? "" : "s"} due: ${follow.slice(0, 2).map((f) => f.company).join(", ")}${follow.length > 2 ? "…" : ""}`);
  }
  const closing = (closingRes.data ?? []) as { company: string; closing_date: string }[];
  for (const c of closing.slice(0, 2)) lines.push(`⏰ Closes ${c.closing_date === today ? "today" : "tomorrow"}: ${c.company}`);

  const target = s.daily_target ?? 10;
  lines.push(`🎯 Yesterday ${yRes.count ?? 0}/${target} applied. Today's target: ${target}.`);

  const todayIv = interviews.find((iv) => iv.interview_date === today);
  return {
    title: todayIv ? `Interview today: ${todayIv.company}` : "Good morning! Your job plan for today",
    body: lines.join("\n"),
    url: todayIv ? "/interviews" : "/",
    tag: `digest-${today}`,
  };
}

export async function GET(req: NextRequest) {
  await connection(); // always run at request time, never cached
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const force = req.nextUrl.searchParams.get("force"); // "digest" = send the summary now (for testing)
  let db: SupabaseClient;
  try {
    db = admin();
  } catch (err) {
    return Response.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
  const report: Record<string, unknown>[] = [];

  // 1. Keep the database active (any query counts)
  const alive = await db.from("settings").select("user_id", { count: "exact", head: true });
  if (alive.error) return Response.json({ error: alive.error.message }, { status: 500 });

  if (!pushConfigured) return Response.json({ ok: true, keptAlive: true, push: "not configured" });

  // 2 + 3. Notifications, per user that has at least one device turned on
  const subsRes = await db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (subsRes.error) return Response.json({ ok: true, keptAlive: true, push: subsRes.error.message });
  const byUser = new Map<string, SubscriptionRow[]>();
  for (const s of (subsRes.data ?? []) as SubscriptionRow[]) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

  for (const [userId, subs] of byUser) {
    const sRes = await db.from("settings").select("*").eq("user_id", userId).maybeSingle();
    const s: SettingsRow = (sRes.data as SettingsRow | null) ?? { user_id: userId };
    const now = localNow(s.timezone || "Asia/Colombo");
    const entry: Record<string, unknown> = { user: userId.slice(0, 8), localTime: `${now.date} ${now.hour}:${String(now.minute).padStart(2, "0")}` };
    const goneIds = new Set<string>();

    // Morning summary: once a day, from 6 AM local time
    const digestDue = s.notify_daily !== false && s.last_digest_date !== now.date && now.hour >= 6;
    if (force === "digest" || digestDue) {
      const payload = await buildDigest(db, userId, s, now.date);
      const r = await sendPush(subs, payload);
      r.gone.forEach((id) => goneIds.add(id));
      entry.digest = { sent: r.sent, errors: r.errors };
      if (r.sent > 0) await db.from("settings").upsert({ user_id: userId, last_digest_date: now.date }, { onConflict: "user_id" });
    }

    // Interview starting within 90 minutes (needs the reminder_sent_at column to avoid repeats)
    if (s.notify_interviews !== false) {
      const ivRes = await db.from("interviews").select("*").eq("user_id", userId).eq("interview_date", now.date).in("result", ACTIVE_RESULTS);
      const soon = ((ivRes.data ?? []) as InterviewRow[]).filter((iv) => {
        if (!iv.interview_time || !("reminder_sent_at" in iv) || iv.reminder_sent_at) return false;
        const mins = timeToMinutes(iv.interview_time) - now.minutesOfDay;
        return mins > 0 && mins <= 90;
      });
      for (const iv of soon) {
        const mins = timeToMinutes(iv.interview_time!) - now.minutesOfDay;
        const r = await sendPush(subs, {
          title: `Interview in ${mins >= 60 ? `${Math.floor(mins / 60)} h ${mins % 60} min` : `${mins} min`}: ${iv.company}`,
          body: `${formatTime12(iv.interview_time!)} · ${describe(iv)}\nGood luck! 💪`,
          url: "/interviews",
          tag: `interview-${iv.id}`,
        });
        r.gone.forEach((id) => goneIds.add(id));
        if (r.sent > 0) await db.from("interviews").update({ reminder_sent_at: new Date().toISOString() }).eq("id", iv.id);
        entry[`reminder:${iv.company}`] = r.sent;
      }
    }

    if (goneIds.size) await db.from("push_subscriptions").delete().in("id", [...goneIds]);
    report.push(entry);
  }

  return Response.json({ ok: true, keptAlive: true, users: report });
}
