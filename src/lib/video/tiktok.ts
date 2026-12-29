/**
 * TikTok playback on CreatorLab: TikTok's embedded player, exactly as it was before the redesign (it played on the
 * page). Videos are never downloaded or re-hosted.
 *
 * Owner report 2026-12-29: with the extra oEmbed settings (embed_from=oembed, muted autoplay, controls...) TikTok sent
 * phones to TikTok itself instead of playing. So: the original address only, no autoplay; the viewer taps play.
 */
export function tiktokPlayerUrl(videoId: string): string {
  return `https://www.tiktok.com/player/v1/${encodeURIComponent(videoId)}?music_info=1&description=1&rel=0`;
}

/** The video id from our stored TikTok player address (or the id itself). */
export function tiktokIdFromEmbed(embedUrl: string, fallbackId: string): string {
  const m = embedUrl.match(/\/player\/v1\/(\d{6,25})/);
  return m ? m[1] : fallbackId;
}
