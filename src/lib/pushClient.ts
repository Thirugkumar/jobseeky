// Browser side of push notifications: turn on/off for this device.
import { supabase } from "./supabase";

export const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

export function pushSupported(): boolean {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhone/iPad only allow web push when the app was added to the Home Screen. */
export function isIosBrowserTab(): boolean {
  if (typeof window === "undefined") return false;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !standalone;
}

function urlBase64ToUint8Array(base64: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  return existing ?? navigator.serviceWorker.register("/sw.js", { scope: "/" });
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (!pushSupported()) return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return reg ? reg.pushManager.getSubscription() : null;
}

function deviceName(): string {
  const ua = navigator.userAgent;
  const os = /android/i.test(ua) ? "Android" : /iphone|ipad/i.test(ua) ? "iPhone/iPad" : /windows/i.test(ua) ? "Windows" : /mac os/i.test(ua) ? "Mac" : "Other";
  const browser = /edg\//i.test(ua) ? "Edge" : /chrome\//i.test(ua) ? "Chrome" : /firefox\//i.test(ua) ? "Firefox" : /safari\//i.test(ua) ? "Safari" : "Browser";
  return `${browser} on ${os}`;
}

/** Ask permission, subscribe this device and save it. Throws a readable message on failure. */
export async function enablePush(userId: string): Promise<void> {
  if (!pushSupported()) throw new Error("This browser does not support notifications.");
  if (!VAPID_PUBLIC_KEY) throw new Error("Push is not set up on the server yet (NEXT_PUBLIC_VAPID_PUBLIC_KEY is missing).");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Notifications are blocked. Allow them in the browser's site settings (🔒 icon next to the address), then try again.");

  const reg = await registration();
  await navigator.serviceWorker.ready;
  const sub =
    (await reg.pushManager.getSubscription()) ??
    (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) }));
  const json = sub.toJSON();
  const { error } = await supabase()
    .from("push_subscriptions")
    .upsert(
      { user_id: userId, endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? "", auth: json.keys?.auth ?? "", device: deviceName() },
      { onConflict: "endpoint" },
    );
  if (error) {
    throw new Error(
      /push_subscriptions/.test(error.message)
        ? "The database needs the notifications update. Run supabase/updates/02-notifications.sql in the Supabase SQL Editor."
        : error.message,
    );
  }
}

export async function disablePush(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await supabase().from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await sub.unsubscribe();
}

export async function sendTestPush(): Promise<string> {
  const { data } = await supabase().auth.getSession();
  const res = await fetch("/api/push/test", { method: "POST", headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}` } });
  const body = (await res.json()) as { sent?: number; devices?: number; error?: string; errors?: string[] };
  if (!res.ok) throw new Error(body.error ?? "Could not send the test notification.");
  if (!body.sent) throw new Error(`Not delivered. ${body.errors?.join("; ") ?? ""}`);
  return `Test sent to ${body.sent} device${body.sent === 1 ? "" : "s"}. It should appear in a few seconds.`;
}
