import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { isLiveNiche } from "@/lib/constants/niches";
import { ACTIVE_NICHE_COOKIE, landingNiche, nicheFeedPath } from "@/lib/niches/landing";
import { NichePicker } from "@/components/niches/NichePicker";

export const dynamic = "force-dynamic";

/**
 * /niches (redesign Phase 1: pick once, then straight to content)
 * FR-8:  the niches are listed and a user must pick one before viewing creators (the picker below).
 * FR-10: a user with saved niches opens straight on a saved niche's feed (the one they last viewed, else the first).
 * The picker shows only when the user has no saved niche, or when they ask for it ("Change niche": ?change=1).
 */
export default async function NichesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  let saved: string[] = [];
  if (user) {
    const { data } = await supabase.from("user_niches").select("niche_id").eq("user_id", user.id);
    saved = ((data as { niche_id: string }[] | null) || []).map((r) => r.niche_id).filter((id) => isLiveNiche(id));
  }

  const changing = params.change === "1";
  const remembered = (await cookies()).get(ACTIVE_NICHE_COOKIE)?.value;
  const target = landingNiche(saved, remembered ? decodeURIComponent(remembered) : null);
  // A video link without a niche (e.g. from the admin portal) opens on the user's niche; the feed fetches the video by id
  const video = typeof params.video === "string" ? params.video : null;
  if (!changing && target) redirect(nicheFeedPath(target, video));

  return <NichePicker saved={saved} mode={saved.length ? "change" : "first"} />;
}
