"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, MessageSquare, PenLine, Play, X, Lightbulb } from "lucide-react";
import type { CreatorData, VideoData } from "@/lib/constants/creators";
import { isTrack, TRACK_LABEL } from "@/lib/learning/tracks";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useDismiss } from "@/components/ui/useDismiss";
import { YouTubePlayer, youtubeIdFromEmbed } from "@/components/creators/YouTubePlayer";
import { ThumbImage } from "@/components/creators/ThumbImage";
import { ShareVideoButton } from "@/components/share/ShareButton";
import { cn } from "@/lib/utils";
import { tiktokIdFromEmbed, tiktokPlayerUrl } from "@/lib/video/tiktok";

export interface WatchItem {
  video: VideoData;
  creator: CreatorData;
}

/** Data Saver: the phone's "save data" setting, or the user's choice in CreatorLab (Phase 4 adds the switch). */
export function useDataSaver() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const conn = (navigator as any).connection;
    const read = () => setOn(Boolean(conn?.saveData) || localStorage.getItem("creatorlab:data-saver") === "1");
    read();
    conn?.addEventListener?.("change", read);
    return () => conn?.removeEventListener?.("change", read);
  }, []);
  return on;
}

/**
 * Watch mode (redesign Phase 2): full screen, one video per screen, swipe up for the next.
 * Only the video on screen has a player (official YouTube / TikTok players), so at most one plays and a video
 * stops as soon as it leaves the screen. The next video's thumbnail is loaded ahead; with Data Saver nothing
 * plays until tapped. Right rail: Save, Comment, Share, Why this worked, Make my own version. Bottom strip:
 * creator, title, track and the curator's note. Closes with X, Escape and Back.
 */
export function WatchMode({
  items,
  startIndex,
  nicheId,
  saved,
  canSave,
  commentCounts,
  onClose,
  onToggleSave,
  onWhy,
  onComments,
  onWatched,
}: {
  items: WatchItem[];
  startIndex: number;
  nicheId: string;
  saved: Set<string>;
  canSave: boolean;
  commentCounts: Record<string, number>;
  onClose: () => void;
  onToggleSave: (videoId: string) => void;
  onWhy: (item: WatchItem) => void;
  onComments: (item: WatchItem) => void;
  onWatched: (videoId: string) => void;
}) {
  const { t, tx } = useLanguage();
  const close = useDismiss(true, onClose);
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(startIndex);
  const [tapped, setTapped] = useState<string | null>(null);
  const dataSaver = useDataSaver();

  // Start on the chosen video
  useEffect(() => {
    const el = scroller.current?.children[startIndex] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "start" });
  }, [startIndex]);

  // The slide that fills most of the screen is the active one
  useEffect(() => {
    const root = scroller.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.index));
      },
      { root, threshold: 0.6 }
    );
    Array.from(root.children).forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, [items.length]);

  // Counts as watched after 3 seconds on screen
  const activeId = items[active]?.video.id;
  useEffect(() => {
    if (!activeId) return;
    const timer = window.setTimeout(() => onWatched(activeId), 3000);
    return () => window.clearTimeout(timer);
  }, [activeId, onWatched]);

  // Arrow keys move between videos on a computer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const next = Math.min(items.length - 1, Math.max(0, active + (e.key === "ArrowDown" ? 1 : -1)));
      (scroller.current?.children[next] as HTMLElement | undefined)?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [active, items.length]);

  return (
    <div role="dialog" aria-modal="true" aria-label={t("Watch mode")} className="fixed inset-0 z-[55] bg-ink text-white">
      <button
        type="button"
        onClick={close}
        aria-label={t("Close watch mode")}
        className="absolute left-3 top-[calc(12px+env(safe-area-inset-top))] z-20 flex h-11 w-11 items-center justify-center rounded-full bg-ink/60 text-white"
      >
        <X className="h-6 w-6" strokeWidth={2.5} />
      </button>
      <p className="pointer-events-none absolute right-4 top-[calc(20px+env(safe-area-inset-top))] z-20 text-caption font-bold tabular-nums text-white/80">
        {active + 1} / {items.length}
      </p>

      <div ref={scroller} className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((it, i) => {
          const { video, creator } = it;
          const isActive = i === active;
          const near = Math.abs(i - active) <= 1; // load the thumbnail of the next and previous video ahead
          const isTikTok = creator.platform === "tiktok";
          const play = isActive && (!dataSaver || tapped === video.id);
          const track = isTrack(video.track) ? video.track : null;
          return (
            <section key={video.id} data-index={i} className="relative flex h-[100dvh] snap-start snap-always items-center justify-center">
              <div className={cn("relative w-full overflow-hidden bg-ink", isTikTok ? "mx-auto aspect-[9/16] h-full max-h-full max-w-[min(100vw,56.25dvh)]" : "aspect-video max-h-full")}>
                {play ? (
                  isTikTok ? (
                    <iframe
                      src={tiktokPlayerUrl(tiktokIdFromEmbed(video.embed_url, video.id), { autoplay: true })}
                      title={video.title}
                      allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  ) : (
                    <YouTubePlayer videoId={youtubeIdFromEmbed(video.embed_url, video.id)} title={video.title} thumbnailUrl={video.thumbnail_url} />
                  )
                ) : near && video.thumbnail_url ? (
                  <button type="button" onClick={() => setTapped(video.id)} className="relative block h-full w-full" aria-label={t("Play: {title}", { title: video.title })}>
                    <ThumbImage src={video.thumbnail_url} alt="" sizes="100vw" />
                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-16 w-16 items-center justify-center rounded-full bg-ink/70">
                        <Play className="ml-1 h-7 w-7 fill-white text-white" />
                      </span>
                    </span>
                  </button>
                ) : null}
              </div>

              {/* Right action rail */}
              <div className="absolute bottom-[calc(120px+env(safe-area-inset-bottom))] right-2 z-10 flex flex-col items-center gap-3 sm:right-4">
                {canSave && (
                  <RailButton label={saved.has(video.id) ? t("Saved. Tap to remove") : t("Save")} onClick={() => onToggleSave(video.id)} active={saved.has(video.id)}>
                    <Bookmark className="h-6 w-6" fill={saved.has(video.id) ? "currentColor" : "none"} />
                  </RailButton>
                )}
                <RailButton label={t("Discussion: {n} comments", { n: commentCounts[video.id] ?? 0 })} onClick={() => onComments(it)} count={commentCounts[video.id]}>
                  <MessageSquare className="h-6 w-6" />
                </RailButton>
                <ShareVideoButton
                  videoId={video.id}
                  nicheId={nicheId}
                  title={video.title}
                  creatorName={creator.display_name}
                  variant="icon"
                  className="h-12 w-12 rounded-full border-0 bg-ink/60 text-white hover:bg-ink/80 [&_svg]:h-6 [&_svg]:w-6"
                />
                <RailButton label={t("Why this worked")} onClick={() => onWhy(it)} highlight>
                  <Lightbulb className="h-6 w-6" />
                </RailButton>
                <Link
                  href={`/script-generator?fromVideo=${encodeURIComponent(video.id)}&niche=${nicheId}`}
                  aria-label={t("Make my own version")}
                  title={t("Make my own version")}
                  className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-ink"
                >
                  <PenLine className="h-6 w-6" />
                </Link>
              </div>

              {/* Bottom info strip */}
              <div className="absolute inset-x-0 bottom-0 z-[5] bg-ink/75 px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pr-20 pt-3">
                <p className="truncate text-small font-bold">{creator.display_name}</p>
                <p className="mt-0.5 line-clamp-2 text-small text-white/90">{video.title}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-caption">
                  {track && <span className="rounded-full bg-hl-yellow px-2 py-0.5 font-bold text-ink">{t(TRACK_LABEL[track])}</span>}
                  {(creator.criteria_checked || []).slice(0, 1).map((tag) => (
                    <span key={tag} className="max-w-[60vw] truncate rounded-full bg-white/15 px-2 py-0.5">
                      {tx(tag)}
                    </span>
                  ))}
                </div>
                {video.curator_note && <p className="mt-1.5 line-clamp-2 font-serif text-small italic text-hl-yellow">{video.curator_note}</p>}
                {isTikTok && video.video_url && (
                  <a href={video.video_url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex min-h-[36px] items-center text-caption font-bold text-white underline underline-offset-4">
                    {t("Not playing? Open on TikTok")}
                  </a>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function RailButton({ label, onClick, children, active, highlight, count }: { label: string; onClick: () => void; children: React.ReactNode; active?: boolean; highlight?: boolean; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "relative flex h-12 w-12 items-center justify-center rounded-full transition-colors duration-1",
        highlight ? "bg-hl-yellow text-ink" : active ? "bg-white text-ink" : "bg-ink/60 text-white hover:bg-ink/80"
      )}
    >
      {children}
      {typeof count === "number" && count > 0 && (
        <span className="absolute -right-1 -top-1 min-w-[20px] rounded-full bg-white px-1 text-[11px] font-bold leading-5 text-ink tabular-nums">{count}</span>
      )}
    </button>
  );
}
