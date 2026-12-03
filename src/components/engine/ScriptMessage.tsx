"use client";

import { useState } from "react";
import { Check, Clapperboard, Copy, Download, Edit3, PenLine, ThumbsDown, ThumbsUp } from "lucide-react";
import { ScriptText } from "./ScriptText";
import { SoundOffer } from "@/components/sound/SoundOffer";
import { track } from "@/lib/activity/track";
import { formatDuration } from "@/lib/chat/config";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export interface ScriptMeta {
  topic?: string;
  duration_seconds?: number;
  word_count?: number;
  runtime_seconds?: number;
  sections?: Array<{ timingMark: string; sectionName: string; content: string }>;
  hint?: string | null;
  script_id?: string | null;
  /** The user's saved thumbs (added when a chat is loaded) */
  rating?: number | null;
}

/**
 * A finished script in the chat: runtime, words, views (chat / editable / timing marks), copy, download,
 * the "How to bring it to life" hint, and (for the latest script) the background sound offer.
 * Produced only from rules & user input (FR-37).
 */
export function ScriptMessage({ script, meta, nicheId, isLatest }: { script: string; meta: ScriptMeta; nicheId: string; isLatest: boolean }) {
  const { t } = useLanguage();
  const [generatedScript, setGeneratedScript] = useState(script);
  const [mode, setMode] = useState<"chat" | "editor" | "breakdown">("chat");
  const [copied, setCopied] = useState(false);
  const sections = meta.sections || [];
  // Phase 4 signals: thumbs up / down and "copied" (only on the user's own saved script)
  const [rating, setRating] = useState<0 | 1 | -1>(meta.rating === 1 ? 1 : meta.rating === -1 ? -1 : 0);
  const sendFeedback = (body: { rating?: 0 | 1 | -1; copied?: true }) => {
    if (!meta.script_id) return;
    fetch("/api/scripts/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ script_id: meta.script_id, ...body }) }).catch(() => {});
  };
  const rate = (r: 1 | -1) => {
    const next = rating === r ? 0 : r;
    setRating(next);
    sendFeedback({ rating: next });
    setReasons([]);
    setReasonsSent(false);
  };
  // After a thumbs down: "What went wrong?" (quick choices, sent as feedback to the team)
  const [reasons, setReasons] = useState<string[]>([]);
  const [reasonsSent, setReasonsSent] = useState(false);
  const REASONS: Array<[string, string]> = [
    ["too_long", "Too long"],
    ["too_short", "Too short"],
    ["wrong_tone", "Wrong tone"],
    ["not_accurate", "Not accurate"],
    ["not_my_niche", "Not my niche"],
    ["repetitive", "Repetitive"],
    ["other", "Other"],
  ];
  const sendReasons = () => {
    if (!meta.script_id || !reasons.length) return;
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "script", script_id: meta.script_id, reasons }) }).catch(() => {});
    setReasonsSent(true);
  };
  const runtime = meta.runtime_seconds || 0;

  const handleCopyScript = () => {
    navigator.clipboard.writeText(generatedScript);
    track("script_copied", { nicheId, metadata: { script_id: meta.script_id ?? null } });
    sendFeedback({ copied: true });
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadScript = () => {
    track("script_downloaded", { nicheId });
    const blob = new Blob([generatedScript], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${(meta.topic || "creator_engine_script").slice(0, 40).replace(/[^\w-]+/g, "_")}_creator_engine.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-3">
      {/* Generated Script header */}
      <div className="flex flex-col gap-2 border-b border-line pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-ink">
            <PenLine className="h-3.5 w-3.5 text-score" /> {t("Generated Script")}
          </span>
          {runtime > 0 && (
            <span className="rounded-full border border-score/30 bg-score/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-score">
              ~{formatDuration(runtime)} runtime
            </span>
          )}
          <span className="text-[11px] tabular-nums text-pencil">
            {meta.word_count ?? 0} words
            {meta.duration_seconds ? ` · asked for ${formatDuration(meta.duration_seconds)}` : ""}
            {sections.length ? ` · ${sections.length} sections` : ""}
          </span>
        </div>
        <div className="sk-tabs flex items-center gap-1 self-start rounded-xl border border-line bg-white p-1" role="tablist" aria-label={t("Script view")}>
          {(
            [
              ["chat", "Read"],
              ["editor", "Edit"],
              ["breakdown", "Timing"],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={mode === v}
              data-active={mode === v}
              onClick={() => {
                if (v === "editor" && mode !== "editor") track("script_edited", { nicheId });
                setMode(v);
              }}
              className={`sk-tab min-h-[36px] rounded-lg px-3 text-xs font-semibold ${mode === v ? "bg-ink text-white" : "text-pencil hover:text-ink"}`}
            >
              {t(label)}
            </button>
          ))}
        </div>
      </div>

      {mode === "chat" ? (
        <ScriptText text={generatedScript} />
      ) : mode === "editor" ? (
        <textarea
          value={generatedScript}
          onChange={(e) => setGeneratedScript(e.target.value)}
          rows={Math.min(24, Math.max(8, generatedScript.split("\n").length + 2))}
          spellCheck
          autoCorrect="on"
          autoCapitalize="sentences"
          aria-label={t("Edit the script")}
          className="sk-input w-full resize-y text-sm leading-relaxed"
        />
      ) : (
        <div className="space-y-2">
          {sections.map((sec, i) => (
            <div key={i} className="rounded-xl border border-line bg-white p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded border border-accent/20 bg-accent/10 px-2 py-0.5 text-[11px] font-bold tabular-nums text-accent">[{sec.timingMark}]</span>
                <span className="text-xs font-bold text-ink">{sec.sectionName}</span>
              </div>
              <p className="pt-1 text-sm leading-relaxed text-pencil">{sec.content}</p>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={handleCopyScript} className="sk-btn-ink flex min-h-[40px] items-center gap-1.5 px-3 text-xs">
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? t("Copied") : t("Copy script")}
        </button>
        <button type="button" onClick={() => setMode(mode === "editor" ? "chat" : "editor")} className="sk-btn flex min-h-[40px] items-center gap-1.5 px-3 text-xs">
          <Edit3 className="h-3.5 w-3.5" /> {mode === "editor" ? "Done editing" : "Edit"}
        </button>
        <button type="button" onClick={handleDownloadScript} className="sk-btn flex min-h-[40px] items-center gap-1.5 px-3 text-xs" title={t("Download as .txt")}>
          <Download className="h-3.5 w-3.5" /> .txt
        </button>
        {meta.script_id && (
          <span className="ml-auto flex items-center gap-1" role="group" aria-label={t("Rate this script")}>
            <button
              type="button"
              onClick={() => rate(1)}
              aria-pressed={rating === 1}
              title={t("Good script")}
              aria-label={t("Good script")}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink ${rating === 1 ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
            >
              <ThumbsUp className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => rate(-1)}
              aria-pressed={rating === -1}
              title={t("Not good")}
              aria-label={t("Not good")}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink ${rating === -1 ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
            >
              <ThumbsDown className="h-4 w-4" />
            </button>
          </span>
        )}
      </div>

      {rating === -1 && meta.script_id && (
        <div className="rounded-xl border-2 border-ink bg-white p-3" role="group" aria-label={t("What went wrong?")}>
          {reasonsSent ? (
            <p className="text-sm text-ink">{t("Thanks. Tell the chat what to change (for example “make it shorter”) and it will rewrite it.")}</p>
          ) : (
            <>
              <p className="text-sm font-bold text-ink">{t("What went wrong?")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {REASONS.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={reasons.includes(id)}
                    onClick={() => setReasons((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]))}
                    className={`min-h-[36px] rounded-full border-2 border-ink px-3 text-xs font-semibold ${reasons.includes(id) ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
                  >
                    {t(label)}
                  </button>
                ))}
              </div>
              <button type="button" onClick={sendReasons} disabled={!reasons.length} className="sk-btn-ink mt-2 min-h-[40px] px-4 text-xs disabled:opacity-40">
                {t("Send")}
              </button>
            </>
          )}
        </div>
      )}

      {meta.hint && (
        <div className="rounded-xl border-2 border-ink bg-hl-mint/60 p-3">
          <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-ink">
            <Clapperboard className="h-4 w-4" /> {t("How to bring it to life")}
          </p>
          <ul className="mt-1.5 space-y-1 text-sm text-ink">
            {meta.hint.split("\n").filter(Boolean).map((line, i) => {
              const [label, ...rest] = line.split(":");
              return (
                <li key={i}>
                  {rest.length ? (
                    <>
                      <span className="font-bold">{label.trim()}:</span>
                      {rest.join(":")}
                    </>
                  ) : (
                    line
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {isLatest && <SoundOffer key={meta.script_id || generatedScript.length} script={generatedScript} nicheId={nicheId} duration={runtime || meta.duration_seconds || 60} />}
    </div>
  );
}
