"use client";

import { useEffect, useRef } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { CHAT_LIMITS } from "@/lib/chat/config";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/** Shown once a chat passes 80% of its length. */
export function ChatLimitWarning({ messages, onStartNew }: { messages: number; onStartNew: () => void }) {
  const { t } = useLanguage();
  const left = Math.max(0, CHAT_LIMITS.maxMessages - messages);
  return (
    <div role="status" className="mx-auto mb-2 flex max-w-4xl flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-hl-yellow px-3 py-2 text-sm text-ink">
      <span>
        {left > 0 ? t("This chat is almost full (about {n} more exchanges). When it ends, everything carries over to a new chat.", { n: Math.ceil(left / 2) }) : t("This chat is almost full. When it ends, everything carries over to a new chat.")}
      </span>
      <button type="button" onClick={onStartNew} className="min-h-[40px] rounded-lg border-2 border-ink bg-white px-3 text-xs font-bold hover:bg-paper-deep">
        {t("Continue in a new chat now")}
      </button>
    </div>
  );
}

/**
 * "This chat is complete." A summary (goals, decisions, scripts written, preferences) is written and a new chat
 * seeded with it is created; "Continue in new chat" opens it.
 */
export function ChatCompleteModal({
  open,
  preparing,
  summary,
  error,
  onContinue,
  onRetry,
  onClose,
}: {
  open: boolean;
  preparing: boolean;
  summary: string | null;
  error: string | null;
  onContinue: () => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const { t, tx } = useLanguage();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open && !preparing) btn.current?.focus();
  }, [open, preparing]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 sm:items-center sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="chat-complete-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border-2 border-ink bg-white p-5 sm:rounded-2xl">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-6 w-6 text-score" />
          <h2 id="chat-complete-title" className="text-xl font-extrabold text-ink">
            {t("This chat is complete.")}
          </h2>
        </div>
        <p className="mt-2 text-sm text-pencil">
          Chats hold up to {CHAT_LIMITS.maxMessages} messages so answers stay sharp. Your goals, decisions, scripts and preferences carry over to a new chat.
        </p>
        {preparing ? (
          <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-ink">
            <Loader2 className="h-4 w-4 animate-spin" /> {t("Writing the summary…")}
          </p>
        ) : error ? (
          <p className="mt-4 rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-700">{tx(error)}</p>
        ) : summary ? (
          <div className="mt-4 rounded-xl border border-line bg-paper-deep p-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-pencil">{t("Carried over")}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{summary}</p>
          </div>
        ) : null}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {error ? (
            <button ref={btn} type="button" onClick={onRetry} className="sk-btn-ink min-h-[48px] flex-1">
              {t("Try again")}
            </button>
          ) : (
            <button ref={btn} type="button" disabled={preparing || !summary} onClick={onContinue} className="sk-btn-ink min-h-[48px] flex-1 disabled:opacity-50">
              {t("Continue in new chat")}
            </button>
          )}
          <button type="button" onClick={onClose} className="sk-btn min-h-[48px] flex-1">
            {t("Stay and read this chat")}
          </button>
        </div>
      </div>
    </div>
  );
}
