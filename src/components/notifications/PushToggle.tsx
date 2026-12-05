"use client";

import { useEffect, useState } from "react";
import { BellRing, Loader2, Share, SquarePlus } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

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
  const { t, tx } = useLanguage();
  const [state, setState] = useState<State>("loading");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  // From the server at runtime (GET /api/push), so a key added on the host works without a code change
  const [publicKey, setPublicKey] = useState("");

  useEffect(() => {
    (async () => {
      const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
      const standalone = window.matchMedia?.("(display-mode: standalone)").matches || (navigator as any).standalone === true;
      let key = "";
      try {
        const res = await fetch("/api/push", { cache: "no-store" });
        const j = res.ok ? await res.json() : null;
        key = j?.configured && typeof j.publicKey === "string" ? j.publicKey : "";
      } catch {}
      setPublicKey(key);
      if (!key) return setState("unavailable");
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
  }, []);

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
        <BellRing className="h-5 w-5" aria-hidden="true" /> {t("Phone notifications")}
      </h2>
      <p className="mt-1 text-sm text-pencil">{t("Optional. Only when the team announces something new; never for anything else. Everything also appears under the bell.")}</p>
      <div className="mt-3">
        {state === "loading" ? (
          <Loader2 className="h-5 w-5 animate-spin text-pencil" />
        ) : state === "ios-install" ? (
          <div className="rounded-lg bg-paper-deep p-3 text-sm text-ink">
            <p className="font-bold">{t("On iPhone and iPad, add CreatorLab to your Home Screen first:")}</p>
            <ol className="mt-2 space-y-2">
              <li className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">1</span>
                <span>
                  {t("In Safari, tap the Share button")} <Share className="mx-0.5 inline h-4 w-4 align-[-2px]" aria-label={t("Share")} />{" "}
                  {t("in the bar at the bottom (on newer iPhones tap ⋯ first, then Share).")}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">2</span>
                <span>
                  {t("Scroll down the list and tap")} <SquarePlus className="mx-0.5 inline h-4 w-4 align-[-2px]" aria-hidden="true" />{" "}
                  <strong>{t("Add to Home Screen")}</strong>, {t("then Add.")}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-bold text-white">3</span>
                <span>
                  {t("Close Safari, open CreatorLab from its new icon, sign in, and come back here: the switch appears.")}
                </span>
              </li>
            </ol>
            <p className="mt-2 text-xs text-pencil">{t("Needs iOS 16.4 or newer (Settings, General, About).")}</p>
          </div>
        ) : state === "unsupported" ? (
          <p className="text-sm text-ink">{t("This browser does not support notifications. You will still see everything under the bell.")}</p>
        ) : state === "unavailable" ? (
          <p className="text-sm text-ink">{t("Phone notifications are not switched on for CreatorLab yet.")}</p>
        ) : state === "blocked" ? (
          <p className="text-sm text-ink">{t("Notifications are blocked for CreatorLab in your browser settings. Allow them there, then come back.")}</p>
        ) : state === "on" ? (
          <button type="button" onClick={turnOff} disabled={busy} className="sk-btn min-h-[44px] px-4 text-sm">
            {busy ? "..." : t("Turn off on this device")}
          </button>
        ) : (
          <button type="button" onClick={turnOn} disabled={busy} className="sk-btn-ink min-h-[44px] px-4 text-sm">
            {busy ? "..." : t("Turn on for this device")}
          </button>
        )}
        {message && (
          <p role="status" className="mt-2 text-sm text-ink">
            {tx(message)}
          </p>
        )}
      </div>
    </section>
  );
}
