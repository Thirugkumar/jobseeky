// Sends a test notification to the signed-in user's own devices.
// Uses the user's login token, so it only ever sees that user's devices (Row Level Security).

import { createClient } from "@supabase/supabase-js";
import { pushConfigured, sendPush, type SubscriptionRow } from "@/lib/server/push";

export async function POST(req: Request) {
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!token || !url || !key) return Response.json({ error: "Not signed in." }, { status: 401 });
  if (!pushConfigured) return Response.json({ error: "Push keys are not set on the server." }, { status: 500 });

  const db = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data: userData, error: userError } = await db.auth.getUser(token);
  if (userError || !userData.user) return Response.json({ error: "Not signed in." }, { status: 401 });

  const { data, error } = await db.from("push_subscriptions").select("id, user_id, endpoint, p256dh, auth");
  if (error) return Response.json({ error: error.message }, { status: 500 });
  const subs = (data ?? []) as SubscriptionRow[];
  if (!subs.length) return Response.json({ error: "No device has notifications turned on." }, { status: 400 });

  const r = await sendPush(subs, {
    title: "JobSeeky notifications are on ✅",
    body: "You will get a morning summary and a reminder before each interview.",
    url: "/settings",
    tag: "test",
  });
  if (r.gone.length) await db.from("push_subscriptions").delete().in("id", r.gone);
  return Response.json({ sent: r.sent, devices: subs.length, errors: r.errors });
}
