import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { NicheFeed } from "@/components/feed/NicheFeed";

export async function generateMetadata({ params }: { params: Promise<{ niche: string }> }): Promise<Metadata> {
  const { niche } = await params;
  const n = getNicheById(niche);
  return { title: n ? `${n.name} · CreatorLab` : "CreatorLab" };
}

/** /niches/<niche>: one niche's media feed (redesign Phase 1). Coming-soon niches go back to the picker. */
export default async function NicheFeedPage({ params }: { params: Promise<{ niche: string }> }) {
  const { niche } = await params;
  if (!getNicheById(niche)) notFound();
  if (!isLiveNiche(niche)) redirect("/niches?change=1");
  return <NicheFeed nicheId={niche} />;
}
