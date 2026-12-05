"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Loader2, Megaphone } from "lucide-react";
import { PushToggle } from "./PushToggle";
import { notifyNotificationsChanged } from "./NotificationList";
import { useLanguage } from "@/components/i18n/LanguageProvider";

type Entry = { id: string; title: string; body: string; link: string | null; published_at: string; unread: boolean };

/**
 * "What's new" (Phase 6): every announcement the team published, newest first, unread ones marked; opening the page
 * marks them read (same as reading them under the bell). Optional phone notifications.
 */
export function WhatsNew() {
  const { t, lang } = useLanguage();
  const [entries, setEntries] = useState<Entry[] | null>(null);
  const [state, setState] = useState<"ok" | "signin" | "error">("ok");

  useEffect(() => {
    fetch("/api/announcements", { cache: "no-store" })
      .then(async (r) => {
        if (r.status === 401) return setState("signin");
        const j = await r.json();
        const list: Entry[] = j.announcements || [];
        setEntries(list);
        const unread = list.filter((e) => e.unread).map((e) => e.id);
        if (unread.length) {
          fetch("/api/announcements", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids: unread }) })
            .then(() => notifyNotificationsChanged()) // the bell badge drops at once
            .catch(() => {});
        }
      })
      .catch(() => setState("error"));
  }, []);

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:py-16">
      <span className="sk-pill">
        <Megaphone className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" /> {t("What's new")}
      </span>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
        {t("New in")} <span className="hl-yellow">CreatorLab</span>
      </h1>
      <p className="mt-3 text-pencil">{t("Features and improvements from the CreatorLab team. Try them while they are fresh.")}</p>

      {state === "signin" ? (
        <p className="mt-8 text-ink">
          <Link href="/signin?redirect=%2Fwhats-new" className="font-bold text-accent underline underline-offset-2">
            {t("Sign in")}
          </Link>{" "}
          {t("to see what's new.")}
        </p>
      ) : state === "error" ? (
        <p className="mt-8 text-ink">{t("Could not load the news. Please reload the page.")}</p>
      ) : entries === null ? (
        <Loader2 className="mt-8 h-6 w-6 animate-spin text-pencil" />
      ) : entries.length === 0 ? (
        <p className="mt-8 rounded-2xl border-2 border-ink bg-white p-5 text-ink">{t("Nothing announced yet. New features will show up here and under the bell.")}</p>
      ) : (
        <ol className="mt-8 space-y-4">
          {entries.map((e) => (
            <li key={e.id} className="rounded-2xl border-2 border-ink bg-white p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-extrabold text-ink">
                  {e.unread && <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full bg-accent align-middle" aria-label={t("New")} />}
                  {e.title}
                </h2>
                <time className="text-xs text-pencil" dateTime={e.published_at}>
                  {new Date(e.published_at).toLocaleDateString(lang === "fr" ? "fr-FR" : undefined, { day: "numeric", month: "short", year: "numeric" })}
                </time>
              </div>
              <p className="mt-1 text-[15px] text-ink">{e.body}</p>
              {e.link && (
                <Link href={e.link} className="sk-btn-ink mt-3 inline-flex min-h-[44px] items-center gap-1.5 px-4 text-sm">
                  {t("Try it")} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </li>
          ))}
        </ol>
      )}

      {state === "ok" && (
        <div className="mt-10">
          <PushToggle />
        </div>
      )}
    </div>
  );
}
