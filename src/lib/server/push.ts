// Server-only helpers for sending web push notifications.
import { sendNotification, setVapidDetails } from "web-push";
import { PORTFOLIO_URL } from "../site";

export type PushPayload = { title: string; body: string; url?: string; tag?: string };
export type SubscriptionRow = { id: string; user_id: string; endpoint: string; p256dh: string; auth: string };

const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const privateKey = process.env.VAPID_PRIVATE_KEY;

export const pushConfigured = Boolean(publicKey && privateKey);

let ready = false;
function setup() {
  if (ready) return;
  if (!pushConfigured) throw new Error("Push keys are missing. Add NEXT_PUBLIC_VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY.");
  // The "subject" tells push services who runs this app (a URL or mailto:).
  setVapidDetails(process.env.VAPID_SUBJECT || PORTFOLIO_URL, publicKey!, privateKey!);
  ready = true;
}

/** Send one message to several devices. Returns how many were sent and which devices are gone (to delete). */
export async function sendPush(subs: SubscriptionRow[], payload: PushPayload) {
  setup();
  let sent = 0;
  const gone: string[] = [];
  const errors: string[] = [];
  await Promise.all(
    subs.map(async (s) => {
      try {
        await sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(payload),
          { TTL: 60 * 60 * 12, urgency: "high" },
        );
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        // 404/410: the browser removed this subscription (notifications turned off, app uninstalled…)
        if (status === 404 || status === 410) gone.push(s.id);
        else errors.push(`${status ?? ""} ${err instanceof Error ? err.message : String(err)}`.trim());
      }
    }),
  );
  return { sent, gone, errors };
}
