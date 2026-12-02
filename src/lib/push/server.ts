import "server-only";
import webpush from "web-push";

/**
 * Web push (Phase 6). Only for users who switched it on; only when an admin publishes an announcement and ticks
 * "also send as a phone notification". Keys come from the environment (VAPID_*), never from the browser.
 */
export function pushConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
}

let configured = false;
function configure() {
  if (configured) return;
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "https://creator-lab-beta.vercel.app",
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!,
    process.env.VAPID_PRIVATE_KEY!
  );
  configured = true;
}

export interface PushTarget {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** Sends one payload to many devices (10 at a time). Endpoints the push service reports gone (404/410) are returned. */
export async function sendPushes(targets: PushTarget[], payload: { title: string; body: string; url: string }) {
  configure();
  const body = JSON.stringify(payload);
  let sent = 0;
  let failed = 0;
  const gone: string[] = [];
  for (let i = 0; i < targets.length; i += 10) {
    await Promise.all(
      targets.slice(i, i + 10).map(async (t) => {
        try {
          await webpush.sendNotification({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, body, { TTL: 60 * 60 * 24 * 3, urgency: "normal" });
          sent++;
        } catch (e: any) {
          failed++;
          if (e?.statusCode === 404 || e?.statusCode === 410) gone.push(t.endpoint);
          else console.warn("[push] send failed:", e?.statusCode || e?.message);
        }
      })
    );
  }
  return { sent, failed, gone };
}
