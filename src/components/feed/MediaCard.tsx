"use client";

import Link from "next/link";
import { Bookmark, Check, Heart, MessageSquare, MoreHorizontal, PenLine, Pencil, Play, ShieldCheck, Trash2 } from "lucide-react";
import type { CreatorData, VideoData } from "@/lib/constants/creators";
import { compactCount, isTrack, TRACK_LABEL, TRACK_TONE } from "@/lib/learning/tracks";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Avatar, Badge, Button, Card, IconButton, Menu } from "@/components/ds";
import { ShareVideoButton } from "@/components/share/ShareButton";
import { ThumbImage } from "@/components/creators/ThumbImage";
import { cn } from "@/lib/utils";

export interface MediaCardProps {
  video: VideoData;
  creator: CreatorData;
  nicheId: string;
  rank?: number;
  saved: boolean;
  /** null = saving is not available yet (migration 19): the Save button is hidden */
  canSave: boolean;
  watched: boolean;
  commentCount: number;
  /** Other videos of the same creator ("More from ...") */
  more?: VideoData[];
  canManage?: boolean;
  /** Favourite creator (heart): kept from the old cards; favourites are listed on the profile */
  favorite?: boolean;
  onToggleFavorite?: () => void;
  priority?: boolean;
  onPlay: () => void;
  onWhy: () => void;
  onComments: () => void;
  onToggleSave: () => void;
  onPickMore?: (videoId: string) => void;
  onEdit?: () => void;
  onDelete?: () => void;
}

/**
 * Feed card (redesign Phase 2): video first. Thumbnail, title, creator, short numbers, up to 2 tags, the curator's
 * "Why it's here", then one action row (Why this worked, Save, Comment, Share) and a quiet "Make my own version"
 * (the pen flow into the Creator Engine). Curator / admin Edit and Delete sit in the "..." menu.
 */
export function MediaCard(p: MediaCardProps) {
  const { t, tx, lang } = useLanguage();
  const { video, creator } = p;
  // Short dates on cards ("25 Nov"), in the site language; the full date stays in the tooltip
  const shortDate = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  };
  const isTikTok = creator.platform === "tiktok";
  const views = compactCount(video.stats.views);
  const likes = compactCount(video.stats.likes);
  const track = isTrack(video.track) ? video.track : null;
  const tags = (creator.criteria_checked || []).filter(Boolean);
  const shownTags = tags.slice(0, track ? 1 : 2);
  const extraTags = tags.length - shownTags.length;

  return (
    <Card as="article" className="flex flex-col overflow-hidden" style={{ contentVisibility: "auto", containIntrinsicSize: "auto 620px" }}>
      {/* Thumbnail: tap to play on CreatorLab */}
      <button
        type="button"
        onClick={p.onPlay}
        className={cn("group relative block w-full overflow-hidden bg-paper-deep text-left", isTikTok ? "aspect-[4/5]" : "aspect-video")}
        aria-label={t("Play: {title}", { title: video.title })}
      >
        {video.thumbnail_url ? (
          <ThumbImage src={video.thumbnail_url} alt="" sizes="(max-width: 767px) 100vw, (max-width: 1279px) 50vw, 400px" priority={p.priority} />
        ) : (
          <span className="flex h-full w-full items-center justify-center px-6 text-center text-small text-pencil">{t("Thumbnail not added yet")}</span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-ink/0 transition-colors duration-2 group-hover:bg-ink/20">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ink/80 text-white">
            <Play className="ml-0.5 h-5 w-5 fill-white" />
          </span>
        </span>
        <Badge tone={isTikTok ? "neutral" : "ink"} className="absolute left-2.5 top-2.5">
          {isTikTok ? "TikTok" : "YouTube"}
          {p.rank ? <span className="tabular-nums opacity-80"> · #{p.rank}</span> : null}
          {/* FR-15 rank */}
        </Badge>
        {p.watched && (
          <Badge tone="mint" className="absolute right-2.5 top-2.5">
            <Check className="h-3 w-3" strokeWidth={3} /> {t("Watched")}
          </Badge>
        )}
        {video.duration_formatted && (
          <span className="absolute bottom-2.5 right-2.5 rounded-md bg-ink/85 px-1.5 py-0.5 text-caption font-bold tabular-nums text-white">{video.duration_formatted}</span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <h3 className="line-clamp-2 break-words text-title text-ink">{video.title}</h3>

        {/* Creator row */}
        <div className="flex min-w-0 items-center gap-2.5">
          <Avatar name={creator.display_name} size="sm" />
          <div className="min-w-0 flex-1">
            <a href={creator.profile_url} target="_blank" rel="noopener noreferrer" className="block truncate text-small font-bold text-ink hover:underline">
              {creator.display_name}
            </a>
            <p className="flex min-w-0 items-center gap-1 text-caption text-pencil">
              <span className="truncate" title={t("checked {date}", { date: creator.followers_checked_on })}>
                {creator.followers_formatted !== "Not shown" ? t("{n} followers", { n: creator.followers_formatted }) : creator.handle}
                <span className="text-pencil-light"> ({t("checked {date}", { date: shortDate(creator.followers_checked_on) })})</span>
              </span>
              <span aria-hidden>·</span>
              <span className="inline-flex shrink-0 items-center text-score" title={t("Curated by {name}", { name: creator.curated_by })}>
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                <span className="sr-only">{t("Curated by {name}", { name: creator.curated_by })}</span>
              </span>
            </p>
          </div>
          {p.onToggleFavorite && (
            <IconButton label={p.favorite ? t("Remove favorite") : t("Bookmark favorite creator")} size="sm" pressed={p.favorite} onClick={p.onToggleFavorite} className={p.favorite ? "bg-hl-pink text-ink border-transparent hover:bg-hl-pink" : ""}>
              <Heart className="h-4 w-4" fill={p.favorite ? "currentColor" : "none"} />
            </IconButton>
          )}
          {p.canManage && (
            <Menu
              label={t("Curator actions")}
              trigger={<MoreHorizontal className="h-5 w-5" />}
              items={[
                ...(p.onEdit ? [{ label: t("Edit"), icon: <Pencil className="h-4 w-4" />, onSelect: p.onEdit }] : []),
                ...(p.onDelete ? [{ label: t("Delete"), icon: <Trash2 className="h-4 w-4" />, onSelect: p.onDelete, danger: true }] : []),
              ]}
            />
          )}
        </div>

        {/* Numbers (FR-18, FR-20: hidden numbers say so, never 0) */}
        <p className="text-small tabular-nums text-pencil">
          {views ? t("{n} views", { n: views }) : t("Views hidden")} · {likes ? t("{n} likes", { n: likes }) : t("Likes hidden")}
          <span className="text-pencil-light" title={video.stats.as_of}> · {t("as of {date}", { date: shortDate(video.stats.as_of) })}</span>
        </p>

        {(track || shownTags.length > 0) && (
          <div className="flex min-w-0 flex-wrap gap-1.5">
            {track && <Badge tone={TRACK_TONE[track]}>{t(TRACK_LABEL[track])}</Badge>}
            {shownTags.map((tag) => (
              <Badge key={tag} tone="neutral" className="max-w-[14rem]" title={tag}>
                {tx(tag)}
              </Badge>
            ))}
            {extraTags > 0 && <Badge tone="neutral">+{extraTags}</Badge>}
          </div>
        )}

        {/* The learning layer: why a curator put this video here */}
        {video.curator_note && (
          <p className="rounded-control bg-hl-yellow/50 px-3 py-2 font-serif text-small italic leading-snug text-ink">
            <span className="font-sans text-caption font-bold not-italic">{t("Why it's here")}:</span> {video.curator_note}
          </p>
        )}

        <div className="mt-auto space-y-2 pt-1">
          <div className="flex items-center gap-1">
            <Button variant="highlight" onClick={p.onWhy} className="min-w-0 flex-1 px-3">
              <PenLine className="hidden h-4 w-4 shrink-0 min-[380px]:block" />
              <span className="truncate">{t("Why this worked")}</span>
              {/* Why this worked (FR-38) */}
            </Button>
            {p.canSave && (
              <IconButton label={p.saved ? t("Saved. Tap to remove") : t("Save")} pressed={p.saved} onClick={p.onToggleSave}>
                <Bookmark className="h-5 w-5" fill={p.saved ? "currentColor" : "none"} />
              </IconButton>
            )}
            <IconButton label={t("Discussion: {n} comments", { n: p.commentCount })} onClick={p.onComments} className="relative">
              <MessageSquare className="h-5 w-5" />
              {p.commentCount > 0 && (
                <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-ink px-1 text-[10px] font-bold leading-[18px] text-white tabular-nums">{p.commentCount}</span>
              )}
            </IconButton>
            <ShareVideoButton videoId={video.id} nicheId={p.nicheId} title={video.title} creatorName={creator.display_name} variant="icon" className="h-11 w-11 border-0 bg-transparent hover:bg-ink/[0.06]" />
          </div>
          <Link
            href={`/script-generator?fromVideo=${encodeURIComponent(video.id)}&niche=${p.nicheId}`}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-control border border-line text-small font-bold text-ink transition-colors duration-1 hover:border-ink hover:bg-paper-deep"
          >
            <PenLine className="h-4 w-4" /> {t("Make my own version")}
          </Link>
        </div>

        {/* More from this creator: a small horizontal row */}
        {p.more && p.more.length > 0 && (
          <div className="border-t border-line pt-3">
            <p className="mb-2 text-caption font-bold text-pencil">{t("More from {name}", { name: creator.display_name })}</p>
            <div className="-mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {p.more.map((v) => (
                <button key={v.id} type="button" onClick={() => p.onPickMore?.(v.id)} className="w-32 shrink-0 text-left" title={v.title}>
                  <span className="relative block aspect-video overflow-hidden rounded-media bg-paper-deep">
                    {v.thumbnail_url && <ThumbImage src={v.thumbnail_url} alt="" sizes="128px" />}
                    {v.duration_formatted && (
                      <span className="absolute bottom-1 right-1 rounded bg-ink/85 px-1 text-[10px] font-bold tabular-nums text-white">{v.duration_formatted}</span>
                    )}
                  </span>
                  <span className="mt-1 line-clamp-2 text-caption text-ink">{v.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

/** Loading placeholder with the card's final shape (no layout jump). */
export function MediaCardSkeleton() {
  return (
    <Card aria-hidden className="overflow-hidden">
      <span className="block aspect-video bg-paper-deep" />
      <div className="space-y-3 p-4">
        <span className="block h-5 w-11/12 rounded bg-paper-deep" />
        <span className="block h-5 w-2/3 rounded bg-paper-deep" />
        <div className="flex items-center gap-2.5">
          <span className="h-8 w-8 rounded-full bg-paper-deep" />
          <span className="h-4 w-1/2 rounded bg-paper-deep" />
        </div>
        <span className="block h-4 w-3/5 rounded bg-paper-deep" />
        <span className="block h-11 w-full rounded-control bg-paper-deep" />
        <span className="block h-11 w-full rounded-control bg-paper-deep" />
      </div>
    </Card>
  );
}
