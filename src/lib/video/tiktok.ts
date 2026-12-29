/**
 * TikTok playback on CreatorLab: TikTok's official embedded player (the same address TikTok's own embed code,
 * oEmbed, gives). Videos are never downloaded or re-hosted.
 * Autoplay only works muted (browser rule); the viewer turns sound on with the player's speaker button.
 */
export function tiktokPlayerUrl(videoId: string, opts: { autoplay?: boolean } = {}): string {
  const q = new URLSearchParams({ embed_from: "oembed", music_info: "1", description: "1", rel: "0", controls: "1", progress_bar: "1", volume_control: "1", fullscreen_button: "1" });
  if (opts.autoplay) {
    q.set("autoplay", "1");
    q.set("muted", "1");
  }
  return `https://www.tiktok.com/player/v1/${encodeURIComponent(videoId)}?${q.toString()}`;
}

/** The video id from our stored TikTok player address (or the id itself). */
export function tiktokIdFromEmbed(embedUrl: string, fallbackId: string): string {
  const m = embedUrl.match(/\/player\/v1\/(\d{6,25})/);
  return m ? m[1] : fallbackId;
}
