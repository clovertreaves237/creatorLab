import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { isVideoId } from "@/lib/comments/shared";
import { getVideoById } from "@/lib/videos/public";
import { getNicheById } from "@/lib/constants/niches";
import { paymentsEnabled } from "@/lib/payments/flag";
import { nicheFeedPath } from "@/lib/niches/landing";
import { PublicVideo } from "@/components/feed/PublicVideo";

export const dynamic = "force-dynamic";
type Params = { params: Promise<{ niche: string; id: string }> };

/** Link preview (WhatsApp, Telegram, X, Facebook...): the video's title, the curator's note or description, its picture. */
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const one = isVideoId(id) ? await getVideoById(id) : null;
  if (!one) return { title: "CreatorLab" };
  const title = `${one.video.title} · ${one.creatorName}`;
  const description = (one.video.curator_note || one.video.short_description || "Watch it on CreatorLab and see why it worked.").slice(0, 200);
  const images = one.video.thumbnail_url ? [{ url: one.video.thumbnail_url, alt: one.video.title }] : undefined;
  return {
    title: `${title} · CreatorLab`,
    description,
    openGraph: { type: "video.other", title, description, images, siteName: "CreatorLab" },
    twitter: { card: images ? "summary_large_image" : "summary", title, description, images: images?.map((i) => i.url) },
  };
}

/**
 * /niches/<niche>/v/<id>: the stable address of one curated video (redesign Phase 3, the link people share).
 * Signed in: opens the video in the niche's feed (closing it returns to the feed).
 * Signed out: the video plays here, with a sign-up prompt for saving, comments and "Why this worked".
 * A wrong niche in the address is corrected to the video's own niche.
 */
export default async function SharedVideoPage({ params }: Params) {
  const { niche, id } = await params;
  if (!isVideoId(id) || !getNicheById(niche)) notFound();
  const one = await getVideoById(id);
  if (!one) notFound();
  if (one.nicheId !== niche) redirect(`/niches/${one.nicheId}/v/${encodeURIComponent(id)}`);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user) redirect(nicheFeedPath(one.nicheId, id));

  return <PublicVideo video={one.video} creatorName={one.creatorName} nicheId={one.nicheId} platform={one.platform} locked={paymentsEnabled()} />;
}
