import { redirect } from "next/navigation";
import { getNicheById } from "@/lib/constants/niches";
import { nicheFeedPath } from "@/lib/niches/landing";

/**
 * Old address of the feed. Kept so links already shared or bookmarked keep working:
 * /creators?niche=<id>[&video=<id>] -> /niches/<id>[?video=<id>];  /creators -> /niches (the user's niche).
 */
export default async function CreatorsRedirect({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await searchParams;
  const niche = typeof p.niche === "string" ? p.niche : "";
  const video = typeof p.video === "string" ? p.video : null;
  if (niche && getNicheById(niche)) redirect(nicheFeedPath(niche, video));
  redirect(video ? `/niches?video=${encodeURIComponent(video)}` : "/niches");
}
