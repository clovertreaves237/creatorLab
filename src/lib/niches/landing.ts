import { ALLOWED_NICHES, isLiveNiche } from "../constants/niches.ts";

/**
 * Niche flow (redesign Phase 1): pick once, then straight to content.
 * The niche a user last viewed is remembered in a cookie (and localStorage) so /niches, the app home and sign-in
 * open straight on that niche's feed. No default niche: it always comes from the user's own saved niches.
 */
export const ACTIVE_NICHE_COOKIE = "creatorlab_niche";

/** Where /niches sends a signed-in user: the remembered niche if it is still saved, else their first saved niche. */
export function landingNiche(saved: string[], remembered?: string | null): string | null {
  const live = saved.filter((id) => isLiveNiche(id));
  if (live.length === 0) return null;
  if (remembered && live.includes(remembered)) return remembered;
  return ALLOWED_NICHES.find((n) => live.includes(n.id))?.id || live[0];
}

/** Feed address for a niche (and optionally a video to open). */
export function nicheFeedPath(nicheId: string, videoId?: string | null): string {
  const base = `/niches/${encodeURIComponent(nicheId)}`;
  return videoId ? `${base}?video=${encodeURIComponent(videoId)}` : base;
}
