import "server-only";
import webpush from "web-push";

/**
 * Web push (Phase 6). Only for users who switched it on; only when an admin publishes an announcement and ticks
 * "also send as a phone notification". Keys come from the environment (VAPID_*), never from the browser.
 */
// Read when the server runs, not frozen at build time: Next.js replaces `process.env.NEXT_PUBLIC_*` in code with the
// value it had during the build, so a key added to Vercel later stayed empty on the live site (2026-12-05: phone
// notifications showed "not switched on yet" and admin pushes were skipped). The names are built at runtime.
function env(...names: string[]): string {
  for (const name of names) {
    const v = process.env[name];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return "";
}
const PUBLIC_KEY_NAMES = ["NEXT_PUBLIC_" + "VAPID_PUBLIC_KEY", "VAPID_" + "PUBLIC_KEY"];
const PRIVATE_KEY_NAME = "VAPID_" + "PRIVATE_KEY";
const SUBJECT_NAME = "VAPID_" + "SUBJECT";

/** The public key (safe to give to browsers; it identifies CreatorLab to the push services). */
export function vapidPublicKey(): string {
  return env(...PUBLIC_KEY_NAMES);
}

/** Which push settings are present on the server (names only, never values): for the admin portal. */
export function pushSetup(): { configured: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!vapidPublicKey()) missing.push(PUBLIC_KEY_NAMES[0]);
  if (!env(PRIVATE_KEY_NAME)) missing.push(PRIVATE_KEY_NAME);
  if (!env(SUBJECT_NAME)) missing.push(SUBJECT_NAME);
  return { configured: Boolean(vapidPublicKey() && env(PRIVATE_KEY_NAME)), missing };
}

export function pushConfigured(): boolean {
  return pushSetup().configured;
}

let configured = false;
function configure() {
  if (configured) return;
  const subject = env(SUBJECT_NAME);
  webpush.setVapidDetails(
    /^(mailto:|https:\/\/)/.test(subject) ? subject : "https://creator-lab-beta.vercel.app",
    vapidPublicKey(),
    env(PRIVATE_KEY_NAME)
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
