"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/*
 * YouTube video played ON CreatorLab (privacy-enhanced youtube-nocookie player, inline on phones).
 * Some channels switch off playback on other websites; YouTube then reports error 101/150. We cannot (and may not)
 * get around that, so instead of YouTube's grey "Video unavailable" box with a link that takes people off the site,
 * we show a clear CreatorLab notice: the video stays on its thumbnail, the user can open it on YouTube in a NEW tab
 * (CreatorLab stays open) or close and pick another video.
 */

type YTPlayer = { destroy: () => void };
type YTNamespace = {
  Player: new (
    el: HTMLElement,
    opts: {
      host?: string;
      videoId: string;
      playerVars?: Record<string, number | string>;
      events?: { onError?: (e: { data: number }) => void; onReady?: () => void };
    }
  ) => YTPlayer;
};
declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<YTNamespace> | null = null;
function loadYouTubeApi(): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      if (window.YT) resolve(window.YT);
    };
    const s = document.createElement("script");
    s.src = "https://www.youtube.com/iframe_api";
    s.async = true;
    s.onerror = () => {
      apiPromise = null;
      reject(new Error("YouTube player could not load"));
    };
    document.head.appendChild(s);
  });
  return apiPromise;
}

/** YouTube's player errors: 100 = removed or private, 101/150 = the owner does not allow other websites. */
export type YouTubeBlock = "not-embeddable" | "unavailable" | "offline";

export function YouTubePlayer({
  videoId,
  title,
  thumbnailUrl,
  autoplay = true,
  onBlocked,
}: {
  videoId: string;
  title: string;
  thumbnailUrl?: string;
  autoplay?: boolean;
  onBlocked?: (reason: YouTubeBlock) => void;
}) {
  const { t } = useLanguage();
  const host = useRef<HTMLDivElement>(null);
  const [blocked, setBlocked] = useState<YouTubeBlock | null>(null);
  const blockedCb = useRef(onBlocked);
  useEffect(() => {
    blockedCb.current = onBlocked;
  }, [onBlocked]);

  useEffect(() => {
    let player: YTPlayer | null = null;
    let cancelled = false;
    setBlocked(null);
    const block = (reason: YouTubeBlock) => {
      if (cancelled) return;
      setBlocked(reason);
      blockedCb.current?.(reason);
    };
    loadYouTubeApi()
      .then((YT) => {
        if (cancelled || !host.current) return;
        // The API replaces this element with the player iframe
        const mount = document.createElement("div");
        host.current.replaceChildren(mount);
        player = new YT.Player(mount, {
          host: "https://www.youtube-nocookie.com",
          videoId,
          playerVars: { autoplay: autoplay ? 1 : 0, rel: 0, playsinline: 1, modestbranding: 1, origin: window.location.origin },
          events: {
            onError: (e) => block(e.data === 101 || e.data === 150 ? "not-embeddable" : "unavailable"),
          },
        });
      })
      .catch(() => block("offline"));
    return () => {
      cancelled = true;
      try {
        player?.destroy();
      } catch {}
    };
  }, [videoId, autoplay]);

  const youtubeUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;

  if (blocked) {
    const message =
      blocked === "not-embeddable"
        ? t("This creator only lets this video play on YouTube itself, so it cannot play inside CreatorLab.")
        : blocked === "unavailable"
          ? t("YouTube says this video is no longer available (removed or made private).")
          : t("The YouTube player could not load. Check your connection and try again.");
    return (
      <div className="relative h-full w-full bg-ink" role="status">
        {thumbnailUrl && <img src={thumbnailUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />}
        <div className="relative flex h-full w-full flex-col items-center justify-center gap-3 p-4 text-center">
          <p className="max-w-sm text-sm font-semibold leading-snug text-white">{message}</p>
          {blocked !== "unavailable" && (
            <a
              href={youtubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border-2 border-white bg-white px-4 text-sm font-bold text-ink"
            >
              <Play className="h-4 w-4 fill-current" />
              {t("Open on YouTube (new tab)")}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <p className="text-[11px] text-white/80">{t("CreatorLab stays open. You can also close this and pick another video.")}</p>
        </div>
      </div>
    );
  }

  return <div ref={host} className="h-full w-full [&>iframe]:h-full [&>iframe]:w-full" aria-label={title} />;
}

/** YouTube video id from our embed URL (https://www.youtube-nocookie.com/embed/<id>) or the id itself. */
export function youtubeIdFromEmbed(embedUrl: string, fallbackId: string): string {
  const m = embedUrl.match(/\/embed\/([A-Za-z0-9_-]{6,20})/);
  return m ? m[1] : fallbackId;
}
