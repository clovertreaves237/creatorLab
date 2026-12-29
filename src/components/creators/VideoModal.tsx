"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark, ExternalLink, PenLine, X } from "lucide-react";
import { VideoData } from "@/lib/constants/creators";
import { VideoAnalysisModal } from "./VideoAnalysisModal";
import { YouTubePlayer, youtubeIdFromEmbed } from "./YouTubePlayer";
import { ThumbImage } from "./ThumbImage";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useDismiss } from "@/components/ui/useDismiss";
import { ShareVideoButton } from "@/components/share/ShareButton";
import { VideoComments } from "@/components/comments/VideoComments";
import { Button, IconButton } from "@/components/ds";
import { compactCount } from "@/lib/learning/tracks";
import { tiktokIdFromEmbed, tiktokPlayerUrl } from "@/lib/video/tiktok";
import { useDataSaver } from "@/lib/data-saver";

type UpNext = VideoData & { creatorName?: string };

interface VideoModalProps {
  video: VideoData | null;
  creatorName: string;
  nicheId: string;
  onClose: () => void;
  /** Visible CreatorLab comments after the thread loads (keeps the badge on the card in step). */
  onCommentCount?: (videoId: string, count: number) => void;
  /** "comments": open scrolled to the discussion (the comment button on a card). */
  focus?: "comments";
  /** "Up next in this track": the next videos in the same learning track (redesign Phase 2). */
  upNext?: UpNext[];
  onPlayNext?: (video: UpNext) => void;
  saved?: boolean;
  canSave?: boolean;
  onToggleSave?: () => void;
}

/**
 * FR-18: Video window with title, short description, publish date, numbers with their 'as of' date, embedded player.
 * FR-19: TikTok official embed and YouTube player playing directly on CreatorLab.
 * FR-20: 'Hidden' when a platform hides a number.
 * Redesign Phase 2: calmer layout (one row of numbers, no boxes in boxes), the curator's "Why it's here",
 * "Up next in this track", Save and Share in the top bar, "Make my own version" as the main action.
 */
export function VideoModal({ video, creatorName, nicheId, onClose, onCommentCount, focus, upNext = [], onPlayNext, saved, canSave, onToggleSave }: VideoModalProps) {
  const { t } = useLanguage();
  const [showAnalysis, setShowAnalysis] = useState(false);
  const dataSaver = useDataSaver(); // Data Saver: the video waits for a tap
  // X, Escape, tap outside and the phone's Back button all close the video and return to the list of videos
  const close = useDismiss(Boolean(video), onClose);
  const videoId = video?.id;
  useEffect(() => {
    if (!videoId || focus !== "comments") return;
    const id = window.setTimeout(() => document.getElementById(`comments-${videoId}`)?.scrollIntoView({ block: "start" }), 80);
    return () => window.clearTimeout(id);
  }, [videoId, focus]);
  if (!video) return null;
  const isYouTube = video.embed_url.includes("youtube");
  const stat = (n: number | null) => (n !== null ? compactCount(n) : null);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/45 sm:items-center sm:p-4 sk-sheet-backdrop-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div role="dialog" aria-modal="true" aria-label={video.title} className="ds-rise flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-card bg-white shadow-e2 sm:rounded-card">
        {/* Top bar: the title shrinks, Save / Share / X always stay visible */}
        <div className="flex items-center gap-1 border-b border-line py-1.5 pl-4 pr-1.5">
          <h3 className="min-w-0 flex-1 truncate text-small font-bold text-ink">
            {creatorName} · {video.title}
          </h3>
          {canSave && onToggleSave && (
            <IconButton label={saved ? t("Saved. Tap to remove") : t("Save")} pressed={saved} onClick={onToggleSave}>
              <Bookmark className="h-5 w-5" fill={saved ? "currentColor" : "none"} />
            </IconButton>
          )}
          <ShareVideoButton videoId={video.id} nicheId={nicheId} title={video.title} creatorName={creatorName} variant="icon" menu="down" className="h-11 w-11 border-0 bg-transparent hover:bg-ink/[0.06]" />
          <button
            type="button"
            onClick={close}
            aria-label={t("Close video")}
            title={t("Close video")}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-ink transition-colors hover:bg-paper-deep"
          >
            <X className="h-5 w-5" strokeWidth={2.5} />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* FR-19 Embedded Player */}
          <div className={`relative overflow-hidden rounded-media bg-ink ${isYouTube ? "w-full aspect-video" : "mx-auto aspect-[9/16] h-[70dvh] max-h-[640px] max-w-full"}`}>
            {isYouTube ? (
              <YouTubePlayer videoId={youtubeIdFromEmbed(video.embed_url, video.id)} title={video.title} thumbnailUrl={video.thumbnail_url} autoplay={!dataSaver} />
            ) : (
              /* TikTok Embed or video player */
              <iframe
                src={tiktokPlayerUrl(tiktokIdFromEmbed(video.embed_url, video.id))}
                title={video.title}
                allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            )}
          </div>

          {/* Title, date, length, description */}
          <div>
            <h2 className="text-h3 text-ink [overflow-wrap:anywhere]">{video.title}</h2>
            <p className="mt-1 text-small text-pencil">
              {t("Published {date}", { date: video.publish_date })}
              {video.duration_formatted ? ` · ${video.duration_formatted}` : ""}
            </p>
            {video.short_description && <p className="mt-3 text-body leading-relaxed text-ink [overflow-wrap:anywhere]">{video.short_description}</p>}
            {!isYouTube && video.video_url && (
              <a href={video.video_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-small font-bold text-accent underline underline-offset-4">
                {t("Not playing? Open on TikTok")} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>

          {/* FR-18 & FR-20: public numbers with their date; 'Hidden' when the platform hides one */}
          <dl className="grid grid-cols-3 divide-x divide-line rounded-card bg-paper-deep/60 py-3 text-center">
            <div>
              <dt className="text-caption text-pencil">{t("Views")}</dt>
              <dd className="text-title tabular-nums text-ink">{video.stats.views !== null ? stat(video.stats.views) : <span className="text-small italic text-pencil">{t("Hidden")}</span>}</dd>
            </div>
            <div>
              <dt className="text-caption text-pencil">{t("Likes")}</dt>
              <dd className="text-title tabular-nums text-ink">{video.stats.likes !== null ? stat(video.stats.likes) : <span className="text-small italic text-pencil">{t("Hidden")}</span>}</dd>
            </div>
            <div>
              <dt className="text-caption text-pencil">{t("Comments")}</dt>
              <dd className="text-title tabular-nums text-ink">{video.stats.comments !== null ? stat(video.stats.comments) : <span className="text-small italic text-pencil">{t("Hidden")}</span>}</dd>
            </div>
          </dl>
          <p className="-mt-4 text-caption text-pencil">
            {t("Public numbers as of {date}.", { date: video.stats.as_of })}
            {(video.stats.views === null || video.stats.likes === null || video.stats.comments === null) && ` ${t("Where a platform hides a number, CreatorLab shows Hidden, not zero.")}`}
          </p>

          {/* The learning layer */}
          {video.curator_note && (
            <p className="rounded-card bg-hl-yellow/50 px-4 py-3 font-serif text-body italic text-ink [overflow-wrap:anywhere]">
              <span className="font-sans text-small font-bold not-italic">{t("Why it's here")}:</span> {video.curator_note}
            </p>
          )}

          {upNext.length > 0 && (
            <section aria-labelledby={`upnext-${video.id}`}>
              <h3 id={`upnext-${video.id}`} className="mb-2 text-title text-ink">
                {t("Up next in this track")}
              </h3>
              <ul className="space-y-2">
                {upNext.map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => onPlayNext?.(v)} className="flex w-full items-center gap-3 rounded-control p-1.5 text-left hover:bg-paper-deep">
                      <span className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-media bg-paper-deep">{v.thumbnail_url && <ThumbImage src={v.thumbnail_url} alt="" sizes="112px" />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-small font-semibold text-ink">{v.title}</span>
                        {v.creatorName && <span className="block truncate text-caption text-pencil">{v.creatorName}</span>}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* CreatorLab discussion: tagged comments from creators in this niche */}
          <VideoComments videoId={video.id} nicheId={nicheId} onCount={onCommentCount ? (n) => onCommentCount(video.id, n) : undefined} />
        </div>

        {/* Footer: learn from it, then make your own */}
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))] sm:px-6">
          <Button variant="highlight" onClick={() => setShowAnalysis(true)} className="flex-1 px-3 sm:flex-none sm:px-4">
            <PenLine className="hidden h-4 w-4 min-[400px]:block" /> {t("Why this worked")}
            {/* (FR-38) */}
          </Button>
          <Link
            href={`/script-generator?fromVideo=${encodeURIComponent(video.id)}&niche=${nicheId}`}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-control border-2 border-ink bg-ink px-3 text-small font-bold text-white hover:bg-ink-soft sm:ml-auto sm:flex-none sm:px-4"
          >
            <PenLine className="hidden h-4 w-4 min-[400px]:block" /> {t("Make my own version")}
          </Link>
        </div>
      </div>

      {showAnalysis && <VideoAnalysisModal video={video} creatorName={creatorName} nicheId={nicheId} onClose={() => setShowAnalysis(false)} />}
    </div>
  );
}
