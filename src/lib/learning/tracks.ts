/**
 * Learning tracks (redesign Phase 2): instead of random recommendations, each niche's videos can be grouped into a
 * structured path. A curator puts a video in one track (videos.track, migration 19). Nothing is guessed: a video
 * without a track is simply in no track.
 */
export const TRACKS = ["hook", "storytelling", "retention", "offers", "editing"] as const;
export type TrackId = (typeof TRACKS)[number];

export const TRACK_LABEL: Record<TrackId, string> = {
  hook: "Hooks",
  storytelling: "Storytelling",
  retention: "Retention",
  offers: "Offers",
  editing: "Editing",
};

/** One line under each track, shown to curators when they choose it. */
export const TRACK_HINT: Record<TrackId, string> = {
  hook: "The first seconds: how the video stops the scroll",
  storytelling: "How the story is built and paced",
  retention: "What keeps people watching to the end",
  offers: "How the video sells or asks for an action",
  editing: "Cuts, captions, sound and visuals",
};

export const TRACK_TONE: Record<TrackId, "yellow" | "sky" | "mint" | "peach" | "pink"> = {
  hook: "yellow",
  storytelling: "sky",
  retention: "mint",
  offers: "peach",
  editing: "pink",
};

export const isTrack = (v: unknown): v is TrackId => typeof v === "string" && (TRACKS as readonly string[]).includes(v);

/** "Up next in this track": the next videos after `currentId` in the same track (feed order), max `max`. */
export function upNextInTrack<T extends { id: string; track?: string | null }>(videos: T[], currentId: string, max = 3): T[] {
  const current = videos.find((v) => v.id === currentId);
  if (!current?.track) return [];
  const same = videos.filter((v) => v.track === current.track);
  const i = same.findIndex((v) => v.id === currentId);
  return [...same.slice(i + 1), ...same.slice(0, i)].slice(0, max);
}

/** Track progress: how many of a track's videos this user has watched. */
export function trackProgress(videos: { id: string; track?: string | null }[], watched: Set<string>, track: TrackId) {
  const inTrack = videos.filter((v) => v.track === track);
  return { total: inTrack.length, watched: inTrack.filter((v) => watched.has(v.id)).length };
}

/** 1.9M, 21.3K, 950: short counts for cards (null stays null: the platform hides it, FR-20). */
export function compactCount(n: number | null | undefined): string | null {
  if (n === null || n === undefined) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 100_000_000 ? 0 : 1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 100_000 ? 0 : 1).replace(/\.0$/, "")}K`;
  return String(n);
}
