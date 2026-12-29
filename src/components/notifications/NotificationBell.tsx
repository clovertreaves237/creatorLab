"use client";

import { sharedGetJson } from "@/lib/http/shared-get";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { HeaderSheet, useHeaderPanel } from "@/components/layout/HeaderSheet";
import { Bell } from "lucide-react";
import { NotificationList, NOTIFICATIONS_CHANGED, notifyNotificationsChanged, type AppNotification } from "./NotificationList";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/** Header bell: unread badge + dropdown. Refreshes every 60 seconds and when the tab regains focus. */
export function NotificationBell() {
  const { t, plural } = useLanguage();
  const { id: panelId, open, setOpen, toggle } = useHeaderPanel();
  const close = useCallback(() => setOpen(false), [setOpen]);
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef<HTMLButtonElement>(null);

  const load = useCallback(async () => {
    try {
      const res = await sharedGetJson("/api/notifications?limit=15");
      if (!res.ok || !res.json) return;
      const json = res.json;
      setItems(json.notifications || []);
      setUnread(json.unread || 0);
    } catch {
      // offline: keep the last state
    }
  }, []);

  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    const onFocus = () => load();
    // Back to the tab or the installed app (iPhone Home Screen apps do not always send "focus")
    const onVisible = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(NOTIFICATIONS_CHANGED, onFocus);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(NOTIFICATIONS_CHANGED, onFocus);
    };
  }, [load]);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ all: true }),
    }).catch(() => {});
    notifyNotificationsChanged(); // this bell and the other one (desktop / phone header) both refresh
  };

  return (
    <>
      <button
        ref={ref}
        type="button"
        data-header-panel-trigger
        onClick={() => {
          toggle();
          if (!open) load();
        }}
        className="relative flex h-10 w-10 items-center justify-center rounded-full text-ink hover:bg-ink/[0.05]"
        aria-label={unread ? plural(unread, "Notifications, {count} unread", "Notifications, {count} unread") : t("Notifications")}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-paper bg-accent px-1 text-[10px] font-bold text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      <HeaderSheet
        id={panelId}
        open={open}
        onClose={close}
        anchorRef={ref}
        title={t("Notifications")}
        closeLabel={t("Close notifications")}
        actions={
          unread > 0 && (
            <button type="button" onClick={markAllRead} className="min-h-[44px] px-2 text-xs font-semibold text-accent hover:underline">
              {t("Mark all read")}
            </button>
          )
        }
        footer={
          <Link
            href="/profile?tab=notifications"
            onClick={close}
            className="block px-3 py-3 text-center text-sm font-semibold text-ink hover:bg-ink/[0.04]"
          >
            {t("See all notifications")}
          </Link>
        }
      >
        <NotificationList items={items} onChanged={load} onNavigate={close} compact />
      </HeaderSheet>
    </>
  );
}
