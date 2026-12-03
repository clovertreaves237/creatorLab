"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Bug, CheckCircle2, HelpCircle, Lightbulb, Loader2, ThumbsUp, X } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

const OPEN_EVENT = "creatorlab:open-feedback";
type Kind = "bug" | "idea" | "question" | "praise";

/** Opens the feedback window from anywhere ("Send feedback" in the menu, Help Center, ...). */
export function openFeedback(kind?: Kind) {
  window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: { kind } }));
}

const KINDS: Array<{ id: Kind; label: string; icon: typeof Bug; placeholder: string }> = [
  { id: "bug", label: "Something is broken", icon: Bug, placeholder: "What happened, and what did you expect? Which page or button?" },
  { id: "idea", label: "Idea", icon: Lightbulb, placeholder: "What would make CreatorLab more useful for you?" },
  { id: "question", label: "Question", icon: HelpCircle, placeholder: "Ask us anything about CreatorLab." },
  { id: "praise", label: "Something I like", icon: ThumbsUp, placeholder: "What works well for you?" },
];

/**
 * Feedback window (Phase 5): kind, optional 1-5 rating, message. The current page and device type are attached
 * so bugs can be reproduced. The team's reply arrives under the bell and on the Help page ("Your feedback").
 */
export function FeedbackDialog() {
  const pathname = usePathname();
  const { t, tx } = useLanguage();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("idea");
  const [rating, setRating] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "signin">("idle");
  const [error, setError] = useState<string | null>(null);
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const k = (e as CustomEvent).detail?.kind as Kind | undefined;
      setKind(k || "idea");
      setRating(null);
      setMessage("");
      setError(null);
      setState("idle");
      setOpen(true);
      setTimeout(() => firstRef.current?.focus(), 0);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open) return null;
  const active = KINDS.find((k) => k.id === kind)!;

  const send = async () => {
    setState("sending");
    setError(null);
    try {
      const device = typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight} ${/Mobi|Android|iPhone/i.test(navigator.userAgent) ? "phone" : "desktop"}` : "";
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, rating, message, page: pathname || "/", device }),
      });
      if (res.status === 401) return setState("signin");
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not send.");
      setState("sent");
    } catch (e: any) {
      setError(e.message);
      setState("idle");
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-ink/40 sm:items-center sm:p-4" onClick={() => setOpen(false)}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border-2 border-ink bg-white p-5 sm:rounded-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="feedback-title" className="text-xl font-extrabold text-ink">
            {t("Send feedback")}
          </h2>
          <button type="button" onClick={() => setOpen(false)} className="-mr-2 -mt-2 flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-paper-deep" aria-label={t("Close")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {state === "sent" ? (
          <div className="py-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-score" />
            <p className="mt-3 text-lg font-extrabold text-ink">{t("Thank you!")}</p>
            <p className="mt-1 text-sm text-pencil">{t("We read every message. If we reply, you will see it under the bell and on the Help page.")}</p>
            <button type="button" onClick={() => setOpen(false)} className="sk-btn-ink mt-5 min-h-[48px] w-full">
              {t("Done")}
            </button>
          </div>
        ) : state === "signin" ? (
          <div className="py-4 text-center">
            <p className="text-sm text-ink">{t("Please sign in to send feedback, so we can reply to you.")}</p>
            <Link href={`/signin?redirect=${encodeURIComponent(pathname || "/")}`} onClick={() => setOpen(false)} className="sk-btn-ink mt-4 inline-flex min-h-[48px] items-center px-6">
              {t("Sign in")}
            </Link>
          </div>
        ) : (
          <>
            <fieldset className="mt-3">
              <legend className="text-sm font-bold text-ink">{t("What is it about?")}</legend>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {KINDS.map((k, i) => {
                  const Icon = k.icon;
                  return (
                    <button
                      key={k.id}
                      ref={i === 0 ? firstRef : undefined}
                      type="button"
                      aria-pressed={kind === k.id}
                      onClick={() => setKind(k.id)}
                      className={`flex min-h-[48px] items-center gap-2 rounded-xl border-2 border-ink px-3 text-left text-sm font-bold ${kind === k.id ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
                    >
                      <Icon className="h-4 w-4 shrink-0" /> {t(k.label)}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <fieldset className="mt-4">
              <legend className="text-sm font-bold text-ink">
                {t("How is CreatorLab working for you?")} <span className="font-normal text-pencil">({t("optional")})</span>
              </legend>
              <div className="mt-2 flex gap-2" role="radiogroup" aria-label={t("Rating from 1 (poor) to 5 (great)")}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    onClick={() => setRating(rating === n ? null : n)}
                    className={`flex h-11 flex-1 items-center justify-center rounded-lg border-2 border-ink text-sm font-extrabold tabular-nums ${rating === n ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div className="mt-1 flex justify-between text-[11px] text-pencil">
                <span>{t("1 poor")}</span>
                <span>{t("5 great")}</span>
              </div>
            </fieldset>

            <label className="mt-4 block text-sm font-bold text-ink">
              {t("Your message")}
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={2000}
                placeholder={t(active.placeholder)}
                spellCheck
                autoCorrect="on"
                autoCapitalize="sentences"
                className="sk-input mt-1 w-full resize-none text-base font-normal"
              />
            </label>
            <p className="mt-1 text-xs text-pencil">{t("We attach this page ({page}) and whether you are on a phone, to help us fix things.", { page: pathname || "/" })}</p>
            {error && <p className="mt-2 rounded-lg border border-red-300 bg-red-50 p-2 text-sm text-red-700">{tx(error)}</p>}
            <button
              type="button"
              onClick={send}
              disabled={state === "sending" || (!message.trim() && !rating)}
              className="sk-btn-ink mt-4 flex min-h-[48px] w-full items-center justify-center gap-2 disabled:opacity-40"
            >
              {state === "sending" && <Loader2 className="h-4 w-4 animate-spin" />} {t("Send")}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
