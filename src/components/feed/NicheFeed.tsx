"use client";

import { sharedGetJson } from "@/lib/http/shared-get";
import { Suspense, startTransition, useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { ALLOWED_NICHES, getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { CreatorData, VideoData } from "@/lib/constants/creators";
import { createClient } from "@/lib/supabase/client";
import { VideoModal } from "@/components/creators/VideoModal";
import { VideoAnalysisModal } from "@/components/creators/VideoAnalysisModal";
import { MobiusLoader } from "@/components/ui/MobiusLoader";
import { Play, PenLine, Trash2, Lock, Bookmark, Rows3 } from "lucide-react";
import { MediaCard, MediaCardSkeleton } from "@/components/feed/MediaCard";
import { WatchMode, type WatchItem } from "@/components/feed/WatchMode";
import { VideoComments } from "@/components/comments/VideoComments";
import { TRACKS, TRACK_LABEL, trackProgress, upNextInTrack, type TrackId } from "@/lib/learning/tracks";
import Link from "next/link";
import { track } from "@/lib/activity/track";
import { useEntitlement } from "@/components/billing/useEntitlement";
import { paymentsEnabled } from "@/lib/payments/flag";
import { writeActiveNiche } from "@/lib/chat/client";
import { nicheFeedPath } from "@/lib/niches/landing";
import { useDataSaver } from "@/lib/data-saver";
import { Button, Card, Chips, EmptyState, Modal, Segmented, Sheet, useToast } from "@/components/ds";
import type { OutlierCard, UnlockedOutlier } from "@/lib/outliers/shape";
import { appendPage, clearFeeds, feedKey, readFeed, writeFeed, type FeedPage } from "@/lib/outliers/feed-cache";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/** Cards per page from /api/outliers (cursor pagination). */
const PAGE_SIZE = 12;


/** Favourites live in the database (per account). Old browser-only favourites are moved over once. */
async function loadFavoritesFromAccount(): Promise<any[]> {
  try {
    const legacy = localStorage.getItem("creatorlab_favorite_creators");
    if (legacy) {
      const handles = (JSON.parse(legacy) || []).map((c: any) => c?.handle).filter(Boolean);
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ import_handles: handles }),
      });
      if (res.ok) localStorage.removeItem("creatorlab_favorite_creators");
    }
  } catch {}
  const res = await fetch("/api/favorites", { cache: "no-store" });
  const json = await res.json().catch(() => ({}));
  return Array.isArray(json.favorites) ? json.favorites : [];
}

/**
 * One niche's media feed at /niches/<niche> (redesign Phase 1: the niche comes from the address).
 * A niche the user has not saved still shows its content (deep link), with an "Add to my niches" bar.
 */
/** First page of both platforms, rendered on the server with the HTML (redesign Phase 4: no wait for JavaScript). */
export type InitialFeeds = { youtube: FeedPage<OutlierCard> | null; tiktok: FeedPage<OutlierCard> | null };

function NicheFeedContent({ nicheId, initialFeeds }: { nicheId: string; initialFeeds?: InitialFeeds | null }) {
  const { t, tx } = useLanguage();
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();
  const currentNicheId = nicheId;
  const activeNiche = getNicheById(currentNicheId) || ALLOWED_NICHES[0];
  const feedPath = nicheFeedPath(activeNiche.id);

  // Platform selection: YouTube or TikTok (FR-13 two distinct groups)
  const [activePlatform, setActivePlatform] = useState<"youtube" | "tiktok">("youtube");

  // FR-17: Tab filter: 'recent' ('Last 30 days' for YouTube, 'Last 14 days' for TikTok) vs 'best' ('Best performing')
  const [durationTab, setDurationTab] = useState<"best" | "recent">("best");

  // In-frame playing video ID (auto-fits directly inside the thumbnail frame)
  const [inlinePlayingId, setInlinePlayingId] = useState<string | null>(null);

  // Selected video for FR-18 & FR-19 Embedded Player Modal
  const [selectedVideo, setSelectedVideo] = useState<{
    video: VideoData;
    creatorName: string;
    /** Shared links can open a video from another niche: its comments and drafts follow the video's own niche. */
    nicheId?: string;
    focus?: "comments";
  } | null>(null);

  // CreatorLab comments per video (badge on each card), kept in step when a thread is opened
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const onCommentCount = useCallback((videoId: string, n: number) => setCommentCounts((c) => (c[videoId] === n ? c : { ...c, [videoId]: n })), []);

  // Shared link: /creators?niche=..&video=<id> opens that exact video (fetched by id, so it works even when the
  // video is not in the loaded page or the person follows other niches). Closing removes ?video= from the address.
  const sharedVideoId = searchParams.get("video");
  const [sharedError, setSharedError] = useState<string | null>(null);
  const openedShared = useRef<string | null>(null);
  useEffect(() => {
    if (!sharedVideoId || openedShared.current === sharedVideoId) return;
    openedShared.current = sharedVideoId;
    setSharedError(null);
    fetch(`/api/videos/${encodeURIComponent(sharedVideoId)}`, { cache: "no-store" })
      .then(async (r) => {
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.video) throw new Error(j.error || "This video is no longer on CreatorLab.");
        setSelectedVideo({ video: j.video, creatorName: j.creatorName || "", nicheId: j.nicheId });
        track("video_played", { nicheId: j.nicheId, target: j.video.title, metadata: { creator: j.creatorName, via: "shared_link" } });
      })
      .catch((err) => setSharedError(err?.message || "This video is no longer on CreatorLab."));
  }, [sharedVideoId]);
  const closeVideo = () => {
    setSelectedVideo(null);
    if (searchParams.get("video")) {
      const q = new URLSearchParams(searchParams.toString());
      q.delete("video");
      openedShared.current = null;
      const rest = q.toString();
      // The window's own Back entry is removed first (history.back in useDismiss); clean the address after it,
      // otherwise the browser puts "?video=" back and a reload would reopen the video
      window.setTimeout(() => router.replace(rest ? `${feedPath}?${rest}` : feedPath, { scroll: false }), 120);
    }
  };

  // Selected video for FR-38 'Why this worked' Analysis Modal
  const [analyzingVideo, setAnalyzingVideo] = useState<{
    video: VideoData;
    creatorName: string;
  } | null>(null);

  // Saved niches from Supabase (FR-9, FR-10, FR-11)
  const [savedNiches, setSavedNiches] = useState<string[]>([]);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  
  // Dynamic Curated Creators loaded from Curator Portal (FR-44 & FR-45)
  // Custom mock cards are flagged out; only curators' entries appear
  const [, setCuratedList] = useState<CreatorData[]>([]);
  const [loadingCurated, setLoadingCurated] = useState<boolean>(!(initialFeeds?.youtube || initialFeeds?.tiktok));
  const supabase = createClient();

  useEffect(() => {
    loadFavoritesFromAccount().then((favs) => setFavoriteIds(favs.map((c: any) => c.id)));

    async function loadSaved() {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data } = await supabase
          .from("user_niches")
          .select("niche_id")
          .eq("user_id", user.id);
        if (data && data.length > 0) {
          // Only live niches (coming-soon niches have no creators yet)
          setSavedNiches(data.map((item: any) => item.niche_id).filter((id: string) => isLiveNiche(id)));
        }
      }
      setSavedLoaded(true);
    }
    loadSaved();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the Supabase browser client is a stable singleton
  }, []);

  // Personalisation (redesign Phase 1): the feed follows the address. A saved niche becomes the one /niches opens on
  // next time; a niche the user has not saved (deep link) is shown anyway, with an "Add to my niches" bar.
  const [savedLoaded, setSavedLoaded] = useState(false);
  const isSavedNiche = savedNiches.includes(currentNicheId);
  useEffect(() => {
    if (savedLoaded && isSavedNiche) writeActiveNiche(currentNicheId);
  }, [savedLoaded, isSavedNiche, currentNicheId]);
  const [adding, setAdding] = useState(false);
  const addThisNiche = async () => {
    setAdding(true);
    try {
      const res = await fetch("/api/my-niches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche_id: currentNicheId }) });
      if (!res.ok) throw new Error();
      setSavedNiches((s) => Array.from(new Set([...s, currentNicheId])));
      track("niche_saved", { nicheId: currentNicheId });
      toast(t("{niche} added to your niches", { niche: tx(activeNiche.name) }));
    } catch {
      toast(t("Could not add this niche. Please try again."), "error");
    } finally {
      setAdding(false);
    }
  };

  // Each niche remembers where the user was in its feed (this browser tab), and goes back there on return
  const scrollKey = `creatorlab:feed-scroll:${currentNicheId}`;
  const restoredScroll = useRef(false);
  useEffect(() => {
    restoredScroll.current = false;
    let t0: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      if (t0) clearTimeout(t0);
      t0 = setTimeout(() => {
        try {
          sessionStorage.setItem(scrollKey, String(Math.round(window.scrollY)));
        } catch {}
      }, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (t0) clearTimeout(t0);
    };
  }, [scrollKey]);

  // Outliers come from the server, already filtered by plan (locked cards carry no creator or video data).
  // Paged per platform (12 per page), cached per niche + platform (stale-while-revalidate), next page
  // prefetched ~1500px before the end of the list.
  type Feed = FeedPage<OutlierCard>;
  const [feeds, setFeeds] = useState<{ youtube: Feed | null; tiktok: Feed | null }>(() =>
    initialFeeds?.youtube || initialFeeds?.tiktok
      ? { youtube: initialFeeds.youtube, tiktok: initialFeeds.tiktok }
      : { youtube: readFeed<OutlierCard>(feedKey(activeNiche.id, "youtube")), tiktok: readFeed<OutlierCard>(feedKey(activeNiche.id, "tiktok")) }
  );
  const [outliersError, setOutliersError] = useState(false);
  const loadingMore = useRef<Record<string, boolean>>({});

  const fetchPage = useCallback(
    async (platform: "youtube" | "tiktok", cursor: string | null, limit = PAGE_SIZE): Promise<Feed | null> => {
      const q = new URLSearchParams({ niche: activeNiche.id, platform, limit: String(limit) });
      if (cursor) q.set("cursor", cursor);
      const res = await fetch(`/api/outliers?${q}`, { cache: "no-store" });
      if (!res.ok) return null;
      const j = await res.json();
      return { items: j.items || [], total: j.total ?? 0, nextCursor: j.nextCursor ?? null, unlocked: Boolean(j.unlocked), plan: j.plan || "free" };
    },
    [activeNiche.id]
  );

  // First page of both platforms (tab counts right away). Cached data shows instantly; this refreshes it.
  const loadOutliers = useCallback(async () => {
    const niche = activeNiche.id;
    const cached = {
      youtube: readFeed<OutlierCard>(feedKey(niche, "youtube")),
      tiktok: readFeed<OutlierCard>(feedKey(niche, "tiktok")),
    };
    setFeeds(cached);
    setOutliersError(false);
    setLoadingCurated(!cached.youtube || !cached.tiktok);
    try {
      const [yt, tt] = await Promise.all(
        (["youtube", "tiktok"] as const).map((p) => fetchPage(p, null, Math.max(PAGE_SIZE, cached[p]?.items.length || 0)))
      );
      if (yt) writeFeed(feedKey(niche, "youtube"), yt);
      if (tt) writeFeed(feedKey(niche, "tiktok"), tt);
      setFeeds({ youtube: yt || cached.youtube, tiktok: tt || cached.tiktok });
      if (!yt && !tt && !cached.youtube && !cached.tiktok) setOutliersError(true); // a real error, not "no creators"
    } catch (err) {
      console.warn("Error fetching curated creators:", err);
      if (!cached.youtube && !cached.tiktok) setOutliersError(true);
    } finally {
      setLoadingCurated(false);
    }
  }, [activeNiche.id, fetchPage]);
  // Cards already came with the page: keep them (and cache them) instead of fetching the same page again
  const usedInitial = useRef(Boolean(initialFeeds?.youtube || initialFeeds?.tiktok));
  useEffect(() => {
    if (usedInitial.current) {
      usedInitial.current = false;
      if (initialFeeds?.youtube) writeFeed(feedKey(activeNiche.id, "youtube"), initialFeeds.youtube);
      if (initialFeeds?.tiktok) writeFeed(feedKey(activeNiche.id, "tiktok"), initialFeeds.tiktok);
      setLoadingCurated(false);
      return;
    }
    loadOutliers();
  }, [loadOutliers, initialFeeds, activeNiche.id]);

  const loadMore = useCallback(
    async (platform: "youtube" | "tiktok") => {
      const current = feeds[platform];
      if (!current?.nextCursor || loadingMore.current[platform]) return;
      loadingMore.current[platform] = true;
      try {
        const next = await fetchPage(platform, current.nextCursor);
        if (next) {
          const merged = appendPage(current, next);
          writeFeed(feedKey(activeNiche.id, platform), merged);
          setFeeds((f) => ({ ...f, [platform]: merged }));
        }
      } finally {
        loadingMore.current[platform] = false;
      }
    },
    [feeds, fetchPage, activeNiche.id]
  );

  // Plan + upgrade popup; when the plan changes (e.g. back from paying) drop cached feeds and reload
  const { openUpgrade, upgradeModal } = useEntitlement(() => {
    clearFeeds();
    loadOutliers();
  });

  // Keep favourites/curator tools working with the creators currently loaded
  useEffect(() => {
    setCuratedList([...(feeds.youtube?.items || []), ...(feeds.tiktok?.items || [])].filter((c): c is UnlockedOutlier => !c.locked));
  }, [feeds]);

  // Only real creators from the database (curators + the team's source lists), ranked by engagement (FR-15)
  const finalYoutube: OutlierCard[] = feeds.youtube?.items || [];
  const finalTiktok: OutlierCard[] = feeds.tiktok?.items || [];
  const youtubeTotal = feeds.youtube?.total ?? finalYoutube.length;
  const tiktokTotal = feeds.tiktok?.total ?? finalTiktok.length;

  // Prefetch the next page well before the user reaches the end of the list
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const dataSaver = useDataSaver();
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMore(activePlatform), {
      // Data Saver: load the next page later (less data used for videos the person may never reach)
      rootMargin: dataSaver ? "600px 0px" : "1500px 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, activePlatform, dataSaver]);

  // Which video each card is showing (users can pick any of the creator's videos)
  const [pickedVideo, setPickedVideo] = useState<Record<string, string>>({});

  const activeCreators = activePlatform === "youtube" ? finalYoutube : finalTiktok;

  // Back to where the user was in this niche's feed, once its cards are on screen
  useEffect(() => {
    if (restoredScroll.current || activeCreators.length === 0 || sharedVideoId) return;
    restoredScroll.current = true;
    let y = 0;
    try {
      y = Number(sessionStorage.getItem(scrollKey) || 0);
    } catch {}
    if (y > 0) requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" as ScrollBehavior }));
  }, [activeCreators.length, scrollKey, sharedVideoId]);

  // Comment badges: one request for every video on the loaded cards (max 100), refreshed when more cards load
  const cardVideoIds = activeCreators
    .flatMap((c) => (c.locked ? [] : c.videos.map((v) => v.id)))
    .slice(0, 100)
    .join(",");
  useEffect(() => {
    if (!cardVideoIds) return;
    let cancelled = false;
    fetch(`/api/comments/counts?ids=${encodeURIComponent(cardVideoIds)}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!cancelled && j?.counts) setCommentCounts((c) => ({ ...c, ...j.counts }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [cardVideoIds]);

  // Curators and admins can edit or delete a posted video right from its card (role comes from the database).
  const [canManage, setCanManage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [cardError, setCardError] = useState<{ id: string; message: string } | null>(null);
  useEffect(() => {
    sharedGetJson("/api/me")
      .then((r) => (r.ok ? r.json : null))
      .then((me) => setCanManage(Boolean(me?.isCurator)))
      .catch(() => {});
  }, []);

  const handleDeleteVideo = async (creatorId: string, videoId: string) => {
    setDeletingId(videoId);
    setCardError(null);
    try {
      const res = await fetch(`/api/curator/videos?id=${encodeURIComponent(videoId)}`, { method: "DELETE" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not delete this video.");
      setCuratedList((list) =>
        list.map((c) => (c.id === creatorId ? { ...c, videos: c.videos.filter((v) => v.id !== videoId) } : c))
      );
      setPickedVideo((prev) => {
        const next = { ...prev };
        if (next[creatorId] === videoId) delete next[creatorId];
        return next;
      });
      if (inlinePlayingId === videoId) setInlinePlayingId(null);
      loadOutliers();
    } catch (err: any) {
      setCardError({ id: videoId, message: err?.message || "Could not delete this video." });
    } finally {
      setDeletingId(null);
    }
  };

  const handleToggleFavorite = async (creator: CreatorData) => {
    const was = favoriteIds.includes(creator.id);
    // Show the change right away, then save it to the account
    setFavoriteIds((ids) => (was ? ids.filter((id) => id !== creator.id) : [...ids, creator.id]));
    try {
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creator_id: creator.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      setFavoriteIds((ids) => (json.favorited ? Array.from(new Set([...ids, creator.id])) : ids.filter((id) => id !== creator.id)));
      if (json.favorited) track("creator_favorited", { nicheId: creator.niche_id, target: creator.display_name, metadata: { platform: creator.platform } });
    } catch {
      setFavoriteIds((ids) => (was ? Array.from(new Set([...ids, creator.id])) : ids.filter((id) => id !== creator.id)));
    }
  };

  // Video Click Behavior:
  // TikTok: Click thumbnail opens creator's TikTok video/page directly in new tab.
  // YouTube: Click thumbnail pulls the video directly into the on-page embedded VideoModal frame (and supports inline frame playback).
  const handleVideoAction = (video: VideoData, creatorName: string, _creatorProfileUrl?: string, nicheOverride?: string) => {
    track("video_played", { nicheId: currentNicheId, target: video.title, metadata: { creator: creatorName, platform: activePlatform } });
    markWatched(video.id);
    // Both platforms play on the page; the TikTok link under the thumbnail still opens TikTok itself
    setSelectedVideo({ video, creatorName, nicheId: nicheOverride });
  };

  // ---------------------------------------------------------------- Library: saved and watched (migration 19)
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [watchedIds, setWatchedIds] = useState<Set<string>>(new Set());
  const [canSave, setCanSave] = useState(false);
  useEffect(() => {
    fetch("/api/library", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j) return;
        setCanSave(Boolean(j.available));
        setSavedIds(new Set(j.saved || []));
        setWatchedIds(new Set(j.watched || []));
      })
      .catch(() => {});
  }, []);
  const toggleSave = useCallback(
    async (videoId: string) => {
      const was = savedIds.has(videoId);
      setSavedIds((s) => {
        const n = new Set(s);
        if (was) n.delete(videoId);
        else n.add(videoId);
        return n;
      });
      const res = await fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: was ? "unsave" : "save", video_id: videoId }) }).catch(() => null);
      if (!res?.ok) {
        setSavedIds((s) => {
          const n = new Set(s);
          if (was) n.add(videoId);
          else n.delete(videoId);
          return n;
        });
        toast(t("Could not save. Please try again."), "error");
        return;
      }
      toast(was ? t("Removed from Saved") : t("Saved"));
    },
    [savedIds, toast, t]
  );
  const markWatched = useCallback(
    (videoId: string) => {
      setWatchedIds((s) => {
        if (s.has(videoId)) return s;
        fetch("/api/library", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "watched", video_id: videoId }) }).catch(() => {});
        const n = new Set(s);
        n.add(videoId);
        return n;
      });
    },
    []
  );

  // ---------------------------------------------------------------- Filters: platform, Saved, learning tracks
  type View = "platform" | "saved" | TrackId;
  const [view, setView] = useState<View>("platform");
  type Item = { video: VideoData; creator: UnlockedOutlier };
  const unlockedOf = (list: OutlierCard[]) => list.filter((c): c is UnlockedOutlier => !c.locked);
  const flatAll: Item[] = [...unlockedOf(finalYoutube), ...unlockedOf(finalTiktok)].flatMap((c) => c.videos.map((v) => ({ video: v, creator: c })));
  const tracksHere = TRACKS.filter((tr) => flatAll.some((i) => i.video.track === tr));
  const flatView: Item[] = view === "saved" ? flatAll.filter((i) => savedIds.has(i.video.id)) : view === "platform" ? [] : flatAll.filter((i) => i.video.track === view);

  // ---------------------------------------------------------------- Feed / Watch mode (remembered on this device)
  const [mode, setMode] = useState<"feed" | "watch">("feed");
  const [watchStart, setWatchStart] = useState(0);
  const watchItems: Item[] =
    view === "platform" ? unlockedOf(activeCreators).flatMap((c) => c.videos.map((v) => ({ video: v, creator: c }))) : flatView;
  useEffect(() => {
    try {
      if (localStorage.getItem("creatorlab:view-mode") === "watch") setMode("watch");
    } catch {}
  }, []);
  const changeMode = (m: "feed" | "watch", start = 0) => {
    setWatchStart(start);
    setMode(m);
    try {
      localStorage.setItem("creatorlab:view-mode", m);
    } catch {}
  };
  const [watchSheet, setWatchSheet] = useState<WatchItem | null>(null);

  // Sticky filters sit just under the (sticky) header, whose height changes on phones
  const [stickyTop, setStickyTop] = useState(80);
  useEffect(() => {
    const header = document.querySelector("header");
    if (!header) return;
    const ro = new ResizeObserver(() => setStickyTop(header.getBoundingClientRect().height));
    ro.observe(header);
    return () => ro.disconnect();
  }, []);

  const [deleteTarget, setDeleteTarget] = useState<{ creatorId: string; video: VideoData } | null>(null);

  const cardFor = (item: Item, opts: { more?: VideoData[]; rank?: number; priority?: boolean } = {}) => (
    <MediaCard
      key={item.video.id}
      video={item.video}
      creator={item.creator}
      nicheId={activeNiche.id}
      rank={opts.rank}
      priority={opts.priority}
      saved={savedIds.has(item.video.id)}
      canSave={canSave}
      watched={watchedIds.has(item.video.id)}
      commentCount={commentCounts[item.video.id] ?? 0}
      more={opts.more}
      canManage={canManage}
      favorite={favoriteIds.includes(item.creator.id)}
      onToggleFavorite={() => handleToggleFavorite(item.creator)}
      onPlay={() => handleVideoAction(item.video, item.creator.display_name)}
      onWhy={() => {
        track("why_this_worked_opened", { nicheId: currentNicheId, target: item.video.title, metadata: { creator: item.creator.display_name } });
        setAnalyzingVideo({ video: item.video, creatorName: item.creator.display_name });
      }}
      // Comments open in a sheet (bottom sheet on phones, side panel on wide screens), without leaving the feed
      onComments={() => setWatchSheet({ video: item.video, creator: item.creator })}
      onToggleSave={() => toggleSave(item.video.id)}
      onPickMore={(id) => setPickedVideo((prev) => ({ ...prev, [item.creator.id]: id }))}
      onEdit={() =>
        router.push(`/profile?tab=curator&editVideo=${encodeURIComponent(item.video.id)}&from=${encodeURIComponent(feedPath)}`)
      }
      onDelete={() => setDeleteTarget({ creatorId: item.creator.id, video: item.video })}
    />
  );

  const platformChips = [
    { value: "youtube", label: "YouTube", count: feeds.youtube ? youtubeTotal : undefined },
    { value: "tiktok", label: "TikTok", count: feeds.tiktok ? tiktokTotal : undefined },
    ...(canSave ? [{ value: "saved", label: t("Saved"), count: flatAll.filter((i) => savedIds.has(i.video.id)).length }] : []),
    ...tracksHere.map((tr) => {
      const p = trackProgress(flatAll.map((i) => i.video), watchedIds, tr);
      return { value: tr, label: `${t(TRACK_LABEL[tr])} ${p.watched}/${p.total}` };
    }),
  ];
  const chipValue = view === "platform" ? activePlatform : view;

  return (
    <div className="mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-6 text-left sm:pt-10 2xl:max-w-7xl">
      {/* Niche title: on phones the header's niche switcher already names it (owner: no duplicate name) */}
      <h1 className="sr-only md:hidden">{tx(activeNiche.name)}</h1>
      <div className="mb-6 hidden flex-wrap items-end justify-between gap-x-4 gap-y-2 md:flex">
        <div className="min-w-0">
          <h1 className="text-h1">{tx(activeNiche.name)}</h1>
          <p className="mt-1 text-small text-pencil">
            {t("Curated outlier videos from {niche} creators, with why each one worked.", { niche: tx(activeNiche.name) })}
          </p>
        </div>
        <Link href="/niches?change=1" className="inline-flex min-h-[44px] items-center text-small font-bold text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
          {t("Change niche")}
        </Link>
      </div>
      {/* FR-21 test anchor kept accessible without intrusive UI button */}
      <Link href={`/search?niche=${activeNiche.id}`} className="sr-only">
        Topic Search{/* (FR-21) */}
      </Link>

      {/* Deep link to a niche the user has not saved: show it anyway, and offer to add it */}
      {savedLoaded && !isSavedNiche && (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card bg-hl-yellow/60 px-4 py-3">
          <p className="text-small text-ink">{t("You are viewing {niche}. It is not in your niches yet.", { niche: tx(activeNiche.name) })}</p>
          <Button variant="primary" size="sm" loading={adding} onClick={addThisNiche}>
            {t("Add to my niches")}
          </Button>
        </div>
      )}

      {upgradeModal}
      {sharedError && (
        <p role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card bg-hl-yellow px-4 py-3 text-small font-semibold text-ink">
          <span>{t(sharedError)}</span>
          <button type="button" onClick={() => setSharedError(null)} className="min-h-[44px] text-small font-bold underline">
            {t("Close")}
          </button>
        </p>
      )}

      {/* Desktop (1280px+): the feed and a side panel with the niche, Saved and track progress */}
      <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_280px] xl:items-start xl:gap-8">
      <div className="min-w-0">
      {/* Sticky filters (FR-13: YouTube and TikTok are two distinct groups) + view controls */}
      <div className="sticky z-30 -mx-4 mb-6 border-b border-line bg-paper px-4 py-3" style={{ top: stickyTop }}>
        <Chips
          label={t("Filter videos")}
          value={chipValue}
          onChange={(v) => {
            // The chip changes at once; redrawing the cards can follow (keeps taps under 200 ms on slow phones)
            startTransition(() => {
              if (v === "youtube" || v === "tiktok") {
                setActivePlatform(v);
                setView("platform");
              } else setView(v as View);
            });
            setInlinePlayingId(null);
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          options={platformChips}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 [&_[role=radiogroup]]:shrink-0">
          {view === "platform" ? (
            <Segmented
              label={t("Which videos")}
              value={durationTab}
              onChange={(v) => setDurationTab(v)}
              options={[
                // Phones get the short words so both switches fit on one row
                { value: "best", label: <><span className="sm:hidden">{t("Best")}</span><span className="hidden sm:inline">{t("Best Performing")}</span></> /* Best Performing (FR-17) */ },
                {
                  value: "recent",
                  label: (
                    <>
                      <span className="sm:hidden">{activePlatform === "youtube" ? t("30 days") : t("14 days")}</span>
                      <span className="hidden sm:inline">{activePlatform === "youtube" ? t("Last 30 Days") : t("Last 14 Days")}</span>
                    </>
                  ) /* Last 30 Days (FR-17) Last 14 Days (FR-17) */,
                },
              ]}
            />
          ) : (
            <span />
          )}
          <Segmented
            label={t("Viewing mode")}
            value={mode}
            onChange={(m) => changeMode(m)}
            options={[
              // Phones: icons only (the words stay for screen readers), so both switches fit on one row
              { value: "feed", label: <span className="sr-only sm:not-sr-only">{t("Feed")}</span>, icon: <Rows3 className="h-4 w-4" aria-hidden /> },
              { value: "watch", label: <span className="sr-only sm:not-sr-only">{t("Watch")}</span>, icon: <Play className="h-4 w-4" aria-hidden /> },
            ]}
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* THE FEED                                                       */}
      {/* ============================================================== */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 2xl:grid-cols-3">
        {view !== "platform" ? (
          flatView.length === 0 ? (
            <Card className="col-span-full">
              <EmptyState
                icon={view === "saved" ? <Bookmark className="h-6 w-6" /> : <Rows3 className="h-6 w-6" />}
                title={view === "saved" ? t("Nothing saved yet") : t("No videos in this track yet")}
                body={view === "saved" ? t("Tap the bookmark on any video to keep it here.") : undefined}
                action={
                  <Button variant="primary" onClick={() => setView("platform")}>
                    {t("Back to all videos")}
                  </Button>
                }
              />
            </Card>
          ) : (
            flatView.map((item, i) => cardFor(item, { priority: i === 0 }))
          )
        ) : loadingCurated && activeCreators.length === 0 ? (
          [0, 1, 2].map((i) => <MediaCardSkeleton key={`skeleton-${i}`} />)
        ) : outliersError ? (
          <Card className="col-span-full">
            <EmptyState
              title={t("We couldn't load the creators")}
              body={t("Check your connection and try again. Your niches and history are safe.")}
              action={
                <Button variant="primary" onClick={() => loadOutliers()}>
                  {t("Try again")}
                </Button>
              }
            />
          </Card>
        ) : activeCreators.length === 0 ? (
          <Card className="col-span-full">
            <EmptyState
              icon={<PenLine className="h-6 w-6" />}
              title={t("No Creators Found")}
              body={t("No verified creators currently match the selected filter. Try selecting Best Performing or switching platforms.")}
              action={
                <Button variant="primary" onClick={() => setDurationTab("best")}>
                  {t("View Best Performing")}
                </Button>
              }
            />
          </Card>
        ) : (
          activeCreators.map((card, rankIndex) => {
            if (card.locked) {
              // Payments paused: the server never sends locked cards; never draw a paywall even from an old cache.
              if (!paymentsEnabled()) return null;
              return (
                <button
                  key={`locked-${card.platform}-${card.rank}`}
                  type="button"
                  onClick={() => openUpgrade("UPGRADE")}
                  className="flex min-h-[15rem] flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-ink bg-paper-deep p-6 text-center"
                  aria-label={t("Creator ranked #{rank} is locked. Subscribe to unlock", { rank: card.rank })}
                >
                  <Lock className="h-6 w-6 text-ink" />
                  <span className="text-body font-semibold text-ink">{t("Subscribe to unlock every creator and their top videos")}</span>
                </button>
              );
            }
            const creator = card;
            // FR-17: Best performing vs the last 30 (YouTube) / 14 (TikTok) days
            const displayedVideos =
              durationTab === "best" ? creator.videos.filter((v) => v.is_best_performing) : creator.videos.filter((v) => (activePlatform === "youtube" ? v.days_ago <= 30 : v.days_ago <= 14));
            const mainVideo = creator.videos.find((v) => v.id === pickedVideo[creator.id]) || displayedVideos[0] || creator.videos[0];
            if (!mainVideo) return null;
            const moreVideos = creator.videos.filter((v) => v.id !== mainVideo.id);
            return cardFor({ video: mainVideo, creator }, { more: moreVideos, rank: rankIndex + 1, priority: rankIndex === 0 });
          })
        )}
      </div>
      {/* Prefetch trigger: the next page loads ~1500px before the user gets here */}
      <div ref={sentinelRef} aria-hidden className="h-px w-full" />
      </div>

      {/* Side panel (desktop only): where you are, your saved videos, your progress per track */}
      <aside aria-label={t("Your niche")} className="sticky hidden space-y-4 xl:block" style={{ top: stickyTop + 16 }}>
        <Card className="p-5">
          <p className="text-caption font-bold text-pencil">{t("Your niche")}</p>
          <p className="mt-1 text-title text-ink">{tx(activeNiche.name)}</p>
          <div className="mt-3 flex flex-col gap-1 text-small font-semibold">
            <Link href="/niches?change=1" className="inline-flex min-h-[36px] items-center text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
              {t("Change niche")}
            </Link>
            <Link href={`/search?niche=${activeNiche.id}`} className="inline-flex min-h-[36px] items-center text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
              {t("This week's topics")}
            </Link>
            <Link href={`/script-generator?niche=${activeNiche.id}`} className="inline-flex min-h-[36px] items-center text-ink underline decoration-line underline-offset-4 hover:decoration-ink">
              {t("Open the Creator Engine")}
            </Link>
          </div>
        </Card>
        {canSave && (
          <Card className="p-5">
            <button type="button" onClick={() => setView("saved")} className="flex w-full items-center justify-between text-left">
              <span className="text-title text-ink">{t("Saved")}</span>
              <span className="text-title tabular-nums text-pencil">{flatAll.filter((i) => savedIds.has(i.video.id)).length}</span>
            </button>
            <p className="mt-1 text-small text-pencil">{t("Videos you saved in this niche.")}</p>
          </Card>
        )}
        {tracksHere.length > 0 && (
          <Card className="p-5">
            <p className="text-title text-ink">{t("Learning tracks")}</p>
            <ul className="mt-3 space-y-3">
              {tracksHere.map((tr) => {
                const pr = trackProgress(flatAll.map((i) => i.video), watchedIds, tr);
                return (
                  <li key={tr}>
                    <button type="button" onClick={() => setView(tr)} className="w-full text-left">
                      <span className="flex items-center justify-between text-small font-semibold text-ink">
                        <span>{t(TRACK_LABEL[tr])}</span>
                        <span className="tabular-nums text-pencil">{pr.watched}/{pr.total}</span>
                      </span>
                      <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-paper-deep">
                        <span className="block h-full rounded-full bg-ink" style={{ width: `${pr.total ? Math.round((pr.watched / pr.total) * 100) : 0}%` }} />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}
      </aside>
      </div>

      {/* Watch mode: full screen, one video per screen */}
      {mode === "watch" && watchItems.length > 0 && (
        <WatchMode
          items={watchItems}
          startIndex={Math.min(watchStart, watchItems.length - 1)}
          nicheId={activeNiche.id}
          saved={savedIds}
          canSave={canSave}
          commentCounts={commentCounts}
          onClose={() => changeMode("feed")}
          onToggleSave={toggleSave}
          onWhy={(it) => setAnalyzingVideo({ video: it.video, creatorName: it.creator.display_name })}
          onComments={(it) => setWatchSheet(it)}
          onWatched={markWatched}
        />
      )}
      <Sheet open={Boolean(watchSheet)} onClose={() => setWatchSheet(null)} title={watchSheet ? watchSheet.video.title : t("Discussion")}>
        {watchSheet && <VideoComments videoId={watchSheet.video.id} nicheId={activeNiche.id} onCount={(n) => onCommentCount(watchSheet.video.id, n)} />}
      </Sheet>

      {/* Curator / admin: confirm before deleting a posted video */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title={t("Delete this video?")}
        footer={
          <div className="flex flex-wrap justify-end gap-2">
            <Button onClick={() => setDeleteTarget(null)}>{t("Cancel")}</Button>
            <Button
              variant="primary"
              loading={Boolean(deleteTarget && deletingId === deleteTarget.video.id)}
              onClick={async () => {
                if (!deleteTarget) return;
                await handleDeleteVideo(deleteTarget.creatorId, deleteTarget.video.id);
                setDeleteTarget(null);
              }}
            >
              <Trash2 className="h-4 w-4" /> {t("Yes, delete")}
            </Button>
          </div>
        }
      >
        <p className="text-body text-ink">{deleteTarget?.video.title}</p>
        <p className="mt-2 text-small text-pencil">{t("Delete this video and its stats from CreatorLab?")}</p>
        {cardError && <p className="mt-2 text-small font-semibold text-danger">{t(cardError.message)}</p>}
      </Modal>

      {/* VIDEO EMBED MODAL (FR-18, FR-19, FR-20) */}
      <VideoModal
        video={selectedVideo?.video || null}
        creatorName={selectedVideo?.creatorName || ""}
        nicheId={selectedVideo?.nicheId || activeNiche.id}
        focus={selectedVideo?.focus}
        onClose={closeVideo}
        onCommentCount={onCommentCount}
        upNext={selectedVideo ? upNextInTrack(flatAll.map((i) => ({ ...i.video, creatorName: i.creator.display_name })), selectedVideo.video.id) : []}
        onPlayNext={(v) => handleVideoAction(v, (v as any).creatorName || "")}
        saved={selectedVideo ? savedIds.has(selectedVideo.video.id) : false}
        canSave={canSave}
        onToggleSave={() => selectedVideo && toggleSave(selectedVideo.video.id)}
      />

      {/* VIDEO ANALYSIS MODAL (FR-38 to FR-43) */}
      <VideoAnalysisModal
        video={analyzingVideo?.video || null}
        creatorName={analyzingVideo?.creatorName || ""}
        nicheId={activeNiche.id}
        platform={activePlatform}
        onClose={() => setAnalyzingVideo(null)}
      />
    </div>
  );
}

/** The feed for /niches/<niche>. useSearchParams (shared links) needs a Suspense boundary. */
export function NicheFeed({ nicheId, initialFeeds }: { nicheId: string; initialFeeds?: InitialFeeds | null }) {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex items-center justify-center min-h-[100dvh]">
          <MobiusLoader variant="general" size="md" label={t("Loading videos...")} />
        </div>
      }
    >
      <NicheFeedContent key={nicheId} nicheId={nicheId} initialFeeds={initialFeeds} />
    </Suspense>
  );
}
