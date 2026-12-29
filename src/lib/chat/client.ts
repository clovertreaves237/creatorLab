"use client";

/**
 * Browser helpers for the Creator Engine.
 *
 * Active niche: there is no default niche. When a user switches niche "everywhere", the choice is remembered on
 * this device so the Creators page and the Creator Engine open on it. Otherwise each page follows the user's
 * own saved niches (first saved niche).
 */
const ACTIVE_NICHE_KEY = "creatorlab:activeNiche";

export function readActiveNiche(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_NICHE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveNiche(id: string) {
  try {
    window.localStorage.setItem(ACTIVE_NICHE_KEY, id);
  } catch {
    /* private mode: ignore */
  }
  // Also a cookie, so the server can open /niches straight on this niche (redesign Phase 1)
  document.cookie = `creatorlab_niche=${encodeURIComponent(id)}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
}

/** Reads a newline-delimited JSON response, calling onEvent for each event. */
export async function readNdjson(res: Response, onEvent: (event: any) => void): Promise<void> {
  if (!res.body) return;
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      try {
        onEvent(JSON.parse(line));
      } catch {
        /* skip a broken line */
      }
    }
  }
  const rest = buffer.trim();
  if (rest) {
    try {
      onEvent(JSON.parse(rest));
    } catch {
      /* ignore */
    }
  }
}

/** Starter prompts per niche, used for the empty chat and for typing suggestions. */
export const STARTERS: Record<string, string[]> = {
  "branding-marketing": [
    "Write a 30 second script selling my product to customers in my city",
    "Give me 5 hook ideas for my small business",
    "How do I make my brand look more premium on TikTok?",
    "Write a 60 second script explaining why my service is worth the price",
    "What should I post this week to get more customers?",
  ],
  "content-creation": [
    "Write a 60 second script on how I grow on TikTok as a beginner",
    "Give me 5 video ideas for my channel this week",
    "How do I keep people watching past the first 3 seconds?",
    "Write a 5 minute YouTube script about my creator journey",
    "What is a good posting schedule for me?",
  ],
  "tech-news": [
    "Write a 60 second script explaining this week's biggest tech news",
    "Give me 5 tech topics that would do well for an African audience",
    "Write a 90 second script reviewing a budget smartphone",
    "How do I explain AI news simply without sounding boring?",
    "Write a 5 minute script on AI tools for students",
  ],
};

export const GENERIC_STARTERS = [
  "Write a 60 second script about my business",
  "Give me 5 hook ideas for my next video",
  "How do I get more views on short videos?",
];

/** Suggestions that match what the user is typing (word starts), most relevant first. */
export function matchSuggestions(input: string, pool: string[], max = 3): string[] {
  const q = input.trim().toLowerCase();
  // Too little typed to guess (e.g. "hi"): no suggestions
  if (q.length < 3) return [];
  const typed = q.split(/\s+/).filter(Boolean);
  const scored = pool
    .map((s) => {
      const low = s.toLowerCase();
      if (low === q) return null;
      const words = low.split(/[^a-z0-9']+/).filter(Boolean);
      // Every typed word must START a word in the suggestion ("hi" never matches "this")
      if (!typed.every((t) => words.some((w) => w.startsWith(t)))) return null;
      const score = (low.startsWith(q) ? 3 : 0) + typed.filter((t) => words.includes(t)).length;
      return { s, score };
    })
    .filter((x): x is { s: string; score: number } => Boolean(x))
    .sort((a, b) => b.score - a.score);
  return Array.from(new Set(scored.map((x) => x.s))).slice(0, max);
}
