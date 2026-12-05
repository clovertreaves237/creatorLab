"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { VideoData } from "@/lib/constants/creators";
import type { VideoInsight } from "@/lib/analysis/insight-core";
import { MobiusLoader } from "@/components/ui/MobiusLoader";
import { X, PenLine, Lightbulb, Award, ArrowRight, AlertCircle, FileText, Info, RotateCcw, Quote } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useDismiss } from "@/components/ui/useDismiss";

interface VideoAnalysisModalProps {
  video: VideoData | null;
  creatorName: string;
  nicheId: string;
  platform?: "youtube" | "tiktok";
  onClose: () => void;
}

const EVIDENCE_LABEL: Record<string, string> = { transcript: "From the video", metadata: "From metadata", inference: "Inference" };
const CONFIDENCE_STYLE: Record<string, string> = {
  high: "bg-ink text-white",
  medium: "border border-ink text-ink",
  low: "border border-line text-pencil",
};

/** "Why this worked": built from the video's real content, cached per video. Runs only when opened (FR-39). */
export function VideoAnalysisModal({ video, creatorName, nicheId, onClose }: VideoAnalysisModalProps) {
  const { t, tx } = useLanguage();
  const [insight, setInsight] = useState<VideoInsight | null>(null);
  const [canRegenerate, setCanRegenerate] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // X, Escape, tap outside and the phone's Back button close it (back to the video or the list)
  const close = useDismiss(Boolean(video), onClose);

  const run = useCallback(
    async (regenerate = false) => {
      if (!video) return;
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/video-analysis", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ videoId: video.id, regenerate }), // every other fact is loaded on the server
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.insight) throw new Error(data.error || "The analysis could not be generated right now.");
        setInsight(data.insight);
        setCanRegenerate(Boolean(data.canRegenerate));
      } catch (err: any) {
        setInsight(null);
        setError(err?.message || "The analysis could not be generated right now.");
      } finally {
        setLoading(false);
      }
    },
    [video]
  );

  useEffect(() => {
    setInsight(null);
    if (video) run();
  }, [video, run]);

  if (!video) return null;
  const fromVideo = insight?.evidence === "video";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-0 sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={t("Why this worked")} className="relative h-[100dvh] w-full max-w-2xl space-y-6 overflow-y-auto bg-white p-5 text-left sm:h-auto sm:max-h-[90dvh] sm:rounded-2xl sm:border-2 sm:border-ink sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-ink pb-4">
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <span className="rounded-full border border-accent/30 bg-accent/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent">
                {t("Why this worked")}
              </span>
              <span className="truncate text-xs text-pencil">&bull; {creatorName}</span>
            </div>
            <h2 className="text-base font-bold leading-tight text-ink sm:text-lg">{video.title}</h2>
          </div>
          <button type="button" onClick={close} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-pencil transition-colors hover:bg-paper-deep hover:text-ink" aria-label={t("Close")}>
            <X className="h-5 w-5" />
          </button>
        </div>

        {loading && (
          <div className="flex min-h-[18rem] flex-col items-center justify-center py-12">
            <MobiusLoader variant="ai" size="lg" label={t("Watching and analysing the video")} sublabel={t("This takes up to a minute the first time, then it's instant.")} />
          </div>
        )}

        {error && !loading && (
          <div className="space-y-3 rounded-2xl border border-red-300 bg-red-50 p-4 text-sm text-red-700">
            <p className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {tx(error)}
            </p>
            <button type="button" onClick={() => run()} className="sk-btn-ink min-h-[44px] px-5 text-sm">
              <RotateCcw className="h-4 w-4" /> {t("Try again")}
            </button>
          </div>
        )}

        {insight && !loading && (
          <div className="space-y-6">
            {/* Honest evidence indicator (replaces the old disclaimer) */}
            <div className={`flex items-start gap-2.5 rounded-xl border-2 p-3.5 text-xs ${fromVideo ? "border-ink bg-white text-ink" : "border-dashed border-ink bg-paper-deep text-ink"}`}>
              {fromVideo ? <FileText className="mt-0.5 h-4 w-4 shrink-0 text-score" /> : <Info className="mt-0.5 h-4 w-4 shrink-0" />}
              <span>
                {fromVideo ? (
                  <>
                    <strong>{t("Based on the video")}</strong>{" "}
                    {insight.coverage ? t("(what is said and shown), covering {coverage}, plus its public stats.", { coverage: insight.coverage }) : t("(what is said and shown), plus its public stats.")}
                  </>
                ) : (
                  <>
                    <strong>{t("Limited analysis: based on metadata only.")}</strong>{" "}
                    {t("No transcript is available for this video, so this uses its caption, public stats and thumbnail.")} {t("It does not claim what is said in the video.")}
                  </>
                )}
              </span>
            </div>

            {/* 1. Summary (+ what happens in the video, when we have it) */}
            <section className="space-y-3">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink">
                <span className="h-2 w-2 rounded-full bg-ink" /> {t("Summary")}
              </h3>
              <p className="rounded-2xl border-2 border-ink bg-white p-4 text-sm leading-relaxed text-ink">{insight.summary}</p>
              {insight.hook && (
                <div className="flex gap-3 rounded-2xl bg-hl-yellow/50 p-4 text-sm text-ink">
                  <Quote className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    <span className="font-bold">{t("Hook at {time}:", { time: insight.hook.at })}</span> &ldquo;{insight.hook.quote}&rdquo;
                  </p>
                </div>
              )}
              {insight.structure.length > 0 && (
                <ol className="space-y-1.5 rounded-2xl border border-line p-4 text-sm text-ink">
                  {insight.structure.map((s, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-12 shrink-0 font-bold tabular-nums">{s.at || "–"}</span>
                      <span>{s.label}</span>
                    </li>
                  ))}
                </ol>
              )}
              {insight.callToAction && (
                <p className="text-sm text-ink">
                  <span className="font-bold">{t("Call to action at {time}:", { time: insight.callToAction.at || "–" })}</span> &ldquo;{insight.callToAction.quote}&rdquo;
                </p>
              )}
            </section>

            {/* 2. Why it worked, each reason with its evidence */}
            <section className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink">
                <span className="h-2 w-2 rounded-full bg-score" /> {t("Why this video worked")}
              </h3>
              {insight.reasons.map((r, i) => (
                <div key={i} className="space-y-2 rounded-xl border-2 border-ink bg-white p-3.5 text-sm">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-md border border-score/30 bg-score/10 px-2 py-0.5 text-[10px] font-bold uppercase text-score">{t("likely")}</span>
                    <span className="rounded-md bg-paper-deep px-2 py-0.5 text-[10px] font-bold uppercase text-ink">{t(EVIDENCE_LABEL[r.evidenceType])}</span>
                    <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${CONFIDENCE_STYLE[r.confidence]}`}>{t(r.confidence === "high" ? "high confidence" : r.confidence === "low" ? "low confidence" : "medium confidence")}</span>
                  </div>
                  <p className="font-semibold leading-relaxed text-ink">{r.reason}</p>
                  {r.evidence && <p className="text-xs leading-relaxed text-pencil">{t("Evidence: {text}", { text: r.evidence })}</p>}
                </div>
              ))}
            </section>

            {/* 3. Three tactical suggestions */}
            <section className="space-y-2.5">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-ink">
                <Lightbulb className="h-3.5 w-3.5 text-amber-700" /> {t("3 tactical suggestions for your video")}
              </h3>
              {insight.suggestions.map((s, i) => (
                <div key={i} className="flex items-start gap-3 rounded-xl border-2 border-ink bg-white p-3.5 text-sm text-ink">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-ink text-[11px] font-bold text-white">{i + 1}</span>
                  <span className="leading-relaxed">{s}</span>
                </div>
              ))}
            </section>

            {insight.verdict && (
              <div className="space-y-1 rounded-2xl border border-accent/50 bg-paper-deep p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-accent">
                  <Award className="h-4 w-4 text-score" /> {t("Verdict")}
                </div>
                <p className="text-sm font-semibold text-ink">&ldquo;{insight.verdict}&rdquo;</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink pt-3">
              <div className="flex gap-2">
                <button type="button" onClick={close} className="min-h-[44px] rounded-xl border-2 border-ink px-4 text-sm font-semibold text-pencil hover:text-ink">
                  {t("Close")}
                </button>
                {canRegenerate && (
                  <button onClick={() => run(true)} className="sk-btn-ghost min-h-[44px] text-sm" title={t("Curators and admins: rebuild this analysis")}>
                    <RotateCcw className="h-4 w-4" /> {t("Regenerate")}
                  </button>
                )}
              </div>
              <Link
                href={`/script-generator?fromVideo=${encodeURIComponent(video.id)}&niche=${nicheId}`}
                onClick={onClose}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-ink px-4 text-sm font-semibold text-white hover:bg-ink-soft"
              >
                <PenLine className="h-4 w-4 text-score" /> {t("Draft a script from this")} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
