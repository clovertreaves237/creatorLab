import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { getCurrentAccount } from "@/lib/auth/roles";
import { loadNicheOutliers, pageOf } from "@/lib/outliers/server";
import { NicheFeed, type InitialFeeds } from "@/components/feed/NicheFeed";

export const dynamic = "force-dynamic";
const FIRST_PAGE = 12;

export async function generateMetadata({ params }: { params: Promise<{ niche: string }> }): Promise<Metadata> {
  const { niche } = await params;
  const n = getNicheById(niche);
  return { title: n ? `${n.name} · CreatorLab` : "CreatorLab" };
}

/**
 * /niches/<niche>: one niche's media feed (redesign Phase 1). Coming-soon niches go back to the picker.
 * Phase 4: the first 12 cards of each platform are read here on the server and arrive with the HTML, so a phone does
 * not wait for the JavaScript and then for a second request before it sees videos. If that read fails, the feed loads
 * them in the browser as before.
 */
export default async function NicheFeedPage({ params }: { params: Promise<{ niche: string }> }) {
  const { niche } = await params;
  if (!getNicheById(niche)) notFound();
  if (!isLiveNiche(niche)) redirect("/niches?change=1");

  let initialFeeds: InitialFeeds | null = null;
  const account = await getCurrentAccount().catch(() => null);
  if (account) {
    const data = await loadNicheOutliers(account, niche).catch(() => null);
    if (data) {
      initialFeeds = {
        youtube: pageOf(data.youtube, 0, FIRST_PAGE, data.plan, data.unlocked),
        tiktok: pageOf(data.tiktok, 0, FIRST_PAGE, data.plan, data.unlocked),
      };
    }
  }
  return <NicheFeed nicheId={niche} initialFeeds={initialFeeds} />;
}
