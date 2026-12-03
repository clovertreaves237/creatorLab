"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bookmark, LifeBuoy, MessageSquare, PenLine, PlayCircle, UserCircle2 } from "lucide-react";
import { useT } from "@/components/i18n/LanguageProvider";

const OPEN_EVENT = "creatorlab:open-tour";
const SEEN_KEY = "creatorlab:tourSeen";

/** Starts the tour again (Help Center "Take the tour"). */
export function openTour() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

const STEPS = [
  {
    icon: Bookmark,
    title: "Welcome to CreatorLab",
    body: "CreatorLab shows you short videos that did far better than usual in your niche, explains why, and helps you write your own script. Everything is free to use.",
    cta: { label: "My niches", href: "/niches" },
  },
  {
    icon: PlayCircle,
    title: "Study the outliers",
    body: "Open a niche, then Creators. Switch between YouTube and TikTok, and tap a video to watch it right on the page.",
    cta: { label: "Open Creators", href: "/creators" },
  },
  {
    icon: PenLine,
    title: "Learn why, then make your own",
    body: "\"Why this worked\" explains the likely reasons a video performed. The pen icon turns that video into an original idea for you in the Creator Engine.",
  },
  {
    icon: MessageSquare,
    title: "Chat with the Creator Engine",
    body: "Ask for a script of any length, ideas or advice. It remembers the whole chat, so you can say \"make it shorter\" or \"in French\". Each niche keeps its own chats.",
    cta: { label: "Open Creator Engine", href: "/script-generator" },
  },
  {
    icon: UserCircle2,
    title: "Make it yours",
    body: "Add your photo, goals, audience and style in your profile, so every reply fits you. Help and Send feedback are in the menu whenever you need them.",
    cta: { label: "My profile", href: "/profile?tab=settings" },
  },
];

const SKIP_PATHS = ["/signin", "/signup", "/verify-email", "/onboarding", "/callback", "/auth"];

/**
 * First-time tour (Phase 5): five short cards, shown once per account (saved on the profile, and on this device as a
 * fallback). Skippable at any step; replayable from the Help Center.
 */
export function FirstRunTour() {
  const t = useT();
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const onOpen = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  // Show once to signed-in users who finished setup, on the app pages (never on sign-in, onboarding or the admin portal)
  useEffect(() => {
    if (pathname === "/" || SKIP_PATHS.some((p) => pathname.startsWith(p))) return;
    if (!["/niches", "/creators", "/script-generator", "/profile", "/help"].some((p) => pathname.startsWith(p))) return;
    try {
      if (localStorage.getItem(SEEN_KEY)) return;
    } catch {}
    let cancelled = false;
    fetch("/api/tour", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (cancelled || !j) return;
        if (j.show) {
          setStep(0);
          setOpen(true);
        } else {
          try {
            localStorage.setItem(SEEN_KEY, "1");
          } catch {}
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  useEffect(() => {
    if (open) titleRef.current?.focus();
  }, [open, step]);

  const finish = () => {
    setOpen(false);
    try {
      localStorage.setItem(SEEN_KEY, "1");
    } catch {}
    fetch("/api/tour", { method: "POST" }).catch(() => {});
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      if (e.key === "ArrowRight") setStep((s) => Math.min(STEPS.length - 1, s + 1));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(0, s - 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
     
  }, [open]);

  if (!open) return null;
  const s = STEPS[step];
  const Icon = s.icon;
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-ink/40 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="tour-title" aria-describedby="tour-body" className="w-full max-w-md rounded-t-2xl border-2 border-ink bg-white p-6 sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <span className="sk-pill">
            {t("Step {n} of {total}", { n: step + 1, total: STEPS.length })}
          </span>
          <button type="button" onClick={finish} className="min-h-[44px] px-2 text-sm font-semibold text-pencil hover:text-ink">
            {t("Skip tour")}
          </button>
        </div>
        <div className="mt-5 flex h-14 w-14 items-center justify-center rounded-full border-2 border-ink bg-hl-yellow">
          <Icon className="h-7 w-7 text-ink" aria-hidden="true" />
        </div>
        <h2 id="tour-title" ref={titleRef} tabIndex={-1} className="mt-4 text-2xl font-extrabold text-ink outline-none">
          {t(s.title)}
        </h2>
        <p id="tour-body" className="mt-2 text-base text-ink">
          {t(s.body)}
        </p>
        {s.cta && (
          <button
            type="button"
            onClick={() => {
              finish();
              router.push(s.cta!.href);
            }}
            className="mt-3 text-sm font-bold text-accent underline underline-offset-2"
          >
            {t(s.cta.label)}
          </button>
        )}
        <div className="mt-6 flex items-center gap-2" aria-hidden="true">
          {STEPS.map((_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i <= step ? "bg-ink" : "bg-line"}`} />
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <button type="button" onClick={() => setStep((n) => Math.max(0, n - 1))} disabled={step === 0} className="sk-btn min-h-[48px] flex-1 disabled:opacity-40">
            {t("Back")}
          </button>
          <button type="button" onClick={() => (last ? finish() : setStep((n) => n + 1))} className="sk-btn-ink min-h-[48px] flex-1">
            {last ? t("Start creating") : t("Next")}
          </button>
        </div>
        {last && (
          <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-pencil">
            <LifeBuoy className="h-3.5 w-3.5" /> {t("Replay this tour any time from Help.")}
          </p>
        )}
      </div>
    </div>
  );
}
