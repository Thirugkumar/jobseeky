"use client";

import { useEffect, useState } from "react";
import { useData } from "./DataProvider";
import { Button, Card, Notice } from "./ui";
import { currentSubscription, disablePush, enablePush, isIosBrowserTab, pushSupported, sendTestPush } from "@/lib/pushClient";

type State = "checking" | "unsupported" | "ios-tab" | "blocked" | "off" | "on";

export function NotificationsCard() {
  const { user, settings, saveSettings } = useData();
  const [state, setState] = useState<State>("checking");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  async function refresh() {
    if (isIosBrowserTab()) return setState("ios-tab");
    if (!pushSupported()) return setState("unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    setState((await currentSubscription()) ? "on" : "off");
  }

  useEffect(() => {
    // Reads browser-only APIs, so it runs after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, []);

  async function run(action: () => Promise<string | void>) {
    setBusy(true);
    setMsg(null);
    try {
      const text = await action();
      if (text) setMsg({ tone: "ok", text });
    } catch (err) {
      setMsg({ tone: "error", text: err instanceof Error ? err.message : String(err) });
    } finally {
      setBusy(false);
      refresh();
    }
  }

  const toggle = (key: "notify_daily" | "notify_interviews", label: string, hint: string) => (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
        checked={settings[key]}
        disabled={busy}
        onChange={(e) => run(() => saveSettings({ [key]: e.target.checked }))}
      />
      <span>
        <span className="font-medium">{label}</span>
        <span className="block text-xs text-ink-2">{hint}</span>
      </span>
    </label>
  );

  return (
    <Card title="Notifications" id="notifications">
      <div className="flex flex-col gap-4">
        {state === "checking" && <p className="text-sm text-ink-2">Checking this device…</p>}

        {state === "unsupported" && <Notice>This browser can’t show notifications. Use Chrome or Edge on your laptop or Android phone.</Notice>}

        {state === "ios-tab" && (
          <Notice>
            On iPhone, notifications only work from the Home Screen app: tap <strong>Share</strong> → <strong>Add to Home Screen</strong>, open
            JobSeeky from there, then come back to this page.
          </Notice>
        )}

        {state === "blocked" && (
          <Notice tone="error">
            Notifications are blocked for this site. Click the 🔒 icon next to the address → <strong>Notifications</strong> → <strong>Allow</strong>,
            then reload the page.
          </Notice>
        )}

        {state === "off" && (
          <div className="flex flex-col gap-2">
            <p className="text-sm text-ink-2">
              Get a morning summary (interviews, follow-ups, deadlines) and a reminder before each interview, on this device.
            </p>
            <div>
              <Button
                variant="primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await enablePush(user.id);
                    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
                    if (tz && tz !== settings.timezone) await saveSettings({ timezone: tz }).catch(() => undefined);
                    return await sendTestPush().catch(() => "Notifications are on for this device.");
                  })
                }
              >
                🔔 Turn on notifications on this device
              </Button>
            </div>
          </div>
        )}

        {state === "on" && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-medium text-ok">✓ Notifications are on for this device.</p>
            {toggle("notify_daily", "Morning summary (about 7 AM)", "Today's and tomorrow's interviews, follow-ups due, deadlines and yesterday's progress.")}
            {toggle("notify_interviews", "Interview reminder", "About 1 hour before an interview that has a time. Needs the 15-minute pinger (see README).")}
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => run(sendTestPush)}>
                Send test notification
              </Button>
              <Button variant="ghost" disabled={busy} onClick={() => run(async () => (await disablePush(), "Notifications turned off for this device."))}>
                Turn off on this device
              </Button>
            </div>
            <p className="text-xs text-ink-2">Turn it on separately on each device (phone, laptop) where you want notifications. Time zone: {settings.timezone}</p>
          </div>
        )}

        {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      </div>
    </Card>
  );
}
