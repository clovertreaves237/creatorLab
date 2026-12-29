"use client";

import Link from "next/link";
import { Bookmark, Lightbulb, MessageSquare, PenLine } from "lucide-react";
import type { VideoData } from "@/lib/constants/creators";
import { compactCount } from "@/lib/learning/tracks";
import { getNicheById } from "@/lib/constants/niches";
import { tiktokIdFromEmbed, tiktokPlayerUrl } from "@/lib/video/tiktok";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { YouTubePlayer, youtubeIdFromEmbed } from "@/components/creators/YouTubePlayer";
import { ThumbImage } from "@/components/creators/ThumbImage";
import { buttonClass, Card } from "@/components/ds";
import { cn } from "@/lib/utils";

/**
 * A shared video, seen by someone who is not signed in (redesign Phase 3). The video plays here with the official
 * player; saving, comments, "Why this worked" and "Make my own version" ask for a free account and bring the person
 * back to this video after signing in. With payments on, only the picture shows (videos are for members).
 */
export function PublicVideo({ video, creatorName, nicheId, platform, locked }: { video: VideoData; creatorName: string; nicheId: string; platform: "youtube" | "tiktok"; locked: boolean }) {
  const { t, tx } = useLanguage();
  const back = encodeURIComponent(`/niches/${nicheId}/v/${video.id}`);
  const niche = getNicheById(nicheId);
  const isTikTok = platform === "tiktok";
  const views = compactCount(video.stats.views);
  const likes = compactCount(video.stats.likes);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:py-10">
      <p className="mb-3 text-small font-bold text-pencil">{t("Shared from CreatorLab · {niche}", { niche: tx(niche?.name || "") })}</p>

      <div className={cn("relative overflow-hidden rounded-media bg-ink", isTikTok ? "mx-auto aspect-[9/16] h-[70dvh] max-h-[640px] max-w-full" : "aspect-video w-full")}>
        {locked ? (
          video.thumbnail_url && <ThumbImage src={video.thumbnail_url} alt="" sizes="100vw" priority />
        ) : isTikTok ? (
          <iframe
            src={tiktokPlayerUrl(tiktokIdFromEmbed(video.embed_url, video.id))}
            title={video.title}
            allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
            allowFullScreen
            className="h-full w-full border-0"
          />
        ) : (
          <YouTubePlayer videoId={youtubeIdFromEmbed(video.embed_url, video.id)} title={video.title} thumbnailUrl={video.thumbnail_url} autoplay={false} />
        )}
      </div>
      {isTikTok && video.video_url && (
        <a href={video.video_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-[44px] items-center text-small font-bold text-accent underline underline-offset-4">
          {t("Not playing? Open on TikTok")}
        </a>
      )}

      <h1 className="mt-5 text-h3 sm:text-h2 [overflow-wrap:anywhere]">{video.title}</h1>
      <p className="mt-1 text-small text-pencil tabular-nums">
        {creatorName} · {views ? t("{n} views", { n: views }) : t("Views hidden")} · {likes ? t("{n} likes", { n: likes }) : t("Likes hidden")}
      </p>
      {video.curator_note && (
        <p className="mt-4 rounded-card bg-hl-yellow/50 px-4 py-3 font-serif text-body italic text-ink [overflow-wrap:anywhere]">
          <span className="font-sans text-small font-bold not-italic">{t("Why it's here")}:</span> {video.curator_note}
        </p>
      )}

      <Card className="mt-6 p-5 sm:p-6">
        <h2 className="text-title text-ink">{t("Learn why it worked, then make your own")}</h2>
        <p className="mt-1 text-small text-pencil">
          {t("CreatorLab is free. With an account you can save this video, read and join the discussion, see why it worked, and turn it into your own script.")}
        </p>
        <ul className="mt-4 grid gap-2 text-small text-ink sm:grid-cols-2">
          <li className="flex items-center gap-2"><Lightbulb className="h-4 w-4" /> {t("Why this worked")}</li>
          <li className="flex items-center gap-2"><MessageSquare className="h-4 w-4" /> {t("Discussion")}</li>
          <li className="flex items-center gap-2"><Bookmark className="h-4 w-4" /> {t("Save")}</li>
          <li className="flex items-center gap-2"><PenLine className="h-4 w-4" /> {t("Make my own version")}</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/signup?redirect=${back}`}
            onClick={() => {
              // Sign-up goes through email verification and setup: remember the video so setup ends on it
              try {
                localStorage.setItem("creatorlab:after-signup", `/niches/${nicheId}/v/${video.id}`);
              } catch {}
            }}
            className={buttonClass({ variant: "primary", size: "lg" })}
          >
            {t("Create a free account")}
          </Link>
          <Link href={`/signin?redirect=${back}`} className={buttonClass({ variant: "secondary", size: "lg" })}>
            {t("Sign in")}
          </Link>
        </div>
      </Card>
    </div>
  );
}
