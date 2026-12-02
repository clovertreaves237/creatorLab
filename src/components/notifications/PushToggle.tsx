"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2 } from "lucide-react";

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

type State = "loading" | "unsupported" | "ios-install" | "blocked" | "off" | "on" | "unavailable";

/**
 * "Phone notifications for what's new" (Phase 6), opt-in per device.
 * iPhone/iPad: only after "Add to Home Screen" (iOS 16.4+), so we explain that instead of a switch.
 */
export function PushToggle() {
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
      if (!publicKey) return setState("unavailable");
      if (ios && !standalone) return setState("ios-install");
      if (!supported) return setState("unsupported");
      if (Notification.permission === "denied") return setState("blocked");
      try {
        const reg = await navigator.serviceWorker.getRegistration("/");
        const sub = reg ? await reg.pushManager.getSubscription() : null;
        setState(sub ? "on" : "off");
      } catch {
        setState("off");
      }
    })();
  }, [publicKey]);

  const turnOn = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setState(permission === "denied" ? "blocked" : "off");
        return;
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ||
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(publicKey) as unknown as BufferSource }));
      const json = sub.toJSON();
      const res = await fetch("/api/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not switch on notifications.");
      setState("on");
      setMessage("On. You will get a notification when the team announces something new.");
    } catch (e: any) {
      setMessage(e?.message || "Could not switch on notifications.");
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub) {
        await fetch("/api/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
        await sub.unsubscribe();
      }
      setState("off");
      setMessage("Off on this device. New things still appear under the bell.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="sk-card p-5" aria-labelledby="push-title">
      <h2 id="push-title" className="flex items-center gap-2 text-lg font-extrabold text-ink">
        <BellRing className="h-5 w-5" aria-hidden="true" /> Phone notifications
      </h2>
      <p className="mt-1 text-sm text-pencil">Optional. Only when the team announces something new; never for anything else. Everything also appears under the bell.</p>
      <div className="mt-3">
        {state === "loading" ? (
          <Loader2 className="h-5 w-5 animate-spin text-pencil" />
        ) : state === "ios-install" ? (
          <p className="rounded-lg bg-paper-deep p-3 text-sm text-ink">
            On iPhone and iPad, first add CreatorLab to your Home Screen: tap <strong>Share</strong>, then <strong>Add to Home Screen</strong>. Open CreatorLab from
            there and switch notifications on here (iOS 16.4 or newer).
          </p>
        ) : state === "unsupported" ? (
          <p className="text-sm text-ink">This browser does not support notifications. You will still see everything under the bell.</p>
        ) : state === "unavailable" ? (
          <p className="text-sm text-ink">Phone notifications are not switched on for CreatorLab yet.</p>
        ) : state === "blocked" ? (
          <p className="text-sm text-ink">Notifications are blocked for CreatorLab in your browser settings. Allow them there, then come back.</p>
        ) : state === "on" ? (
          <button type="button" onClick={turnOff} disabled={busy} className="sk-btn min-h-[44px] px-4 text-sm">
            {busy ? "..." : "Turn off on this device"}
          </button>
        ) : (
          <button type="button" onClick={turnOn} disabled={busy} className="sk-btn-ink min-h-[44px] px-4 text-sm">
            {busy ? "..." : "Turn on for this device"}
          </button>
        )}
        {message && (
          <p role="status" className="mt-2 text-sm text-ink">
            {message}
          </p>
        )}
      </div>
    </section>
  );
}
