/**
 * Niche-anchored topic search (no imports, so tests can load it directly).
 *
 * Owner, 2026-12-05: the Creator Engine's search icon "should pull areas to a particular niche and not random".
 * Before, the whole first line of the message ("Write a 60 second script on how I grow on TikTok as a beginner") was
 * sent as the search, and the niche was only added to topics under 3 words, so results drifted anywhere.
 * Now: request words are removed, the niche anchor is always part of the query, and a result is kept only when it
 * mentions the niche (one of its terms) or the user's topic.
 */
export const NICHE_SEARCH: Record<string, { anchor: string; terms: string[] }> = {
  "branding-marketing": {
    anchor: "marketing|branding",
    terms: ["marketing", "brand", "branding", "advertis", "ads", "customer", "sales", "business", "audience", "social media", "seo", "funnel", "pricing", "growth", "campaign", "influencer"],
  },
  "content-creation": {
    anchor: "content creator|youtuber|tiktok creator",
    terms: ["creator", "content", "youtube", "tiktok", "video", "editing", "script", "views", "subscribers", "shorts", "reels", "instagram", "monetiz", "algorithm", "filming", "camera", "thumbnail"],
  },
  "tech-news": {
    anchor: "tech news|AI|technology",
    terms: ["tech", "ai", "artificial intelligence", "software", "app", "phone", "smartphone", "google", "apple", "openai", "chip", "developer", "gadget", "startup", "robot", "computer", "internet"],
  },
  "faceless-content": {
    anchor: "faceless youtube|faceless channel",
    terms: ["faceless", "channel", "youtube", "automation", "voiceover", "ai video", "b-roll", "stock footage", "cash cow", "shorts", "tiktok"],
  },
  "startups-founders": {
    anchor: "startup|founder",
    terms: ["startup", "founder", "entrepreneur", "funding", "investor", "venture", "pitch", "launch", "bootstrap", "business", "ceo", "saas", "y combinator", "seed"],
  },
};

// Words that describe the request, not the topic ("write a 60 second script on ...")
const STOP = new Set(
  (
    "a an the and or but of on in at to for from with about into over by as is are be was were it its this that these those " +
    "i me my mine we our you your he she they them their what which who how why when where can could should would will " +
    "do does did make give get write create draft help tell show find need want please some any more most best new " +
    "script scripts idea ideas video videos tips tip way ways second seconds sec secs minute minutes min mins hour long " +
    "short quick simple full one two three four five six seven eight nine ten first beginner beginners week today day " +
    "channel post posts caption hook hooks people keep watching past start started"
  ).split(/\s+/)
);

/** Topic words from what the user typed: request words and numbers removed, at most 6 words. */
export function topicKeywords(text: string): string[] {
  return (text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'&-]*/gu) || [])
    .map((w) => w.replace(/'s$/, ""))
    .filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+[a-z]*$/.test(w))
    .filter((w, i, all) => all.indexOf(w) === i)
    .slice(0, 6);
}

/** The search query: the topic words plus the niche anchor (YouTube treats "a|b" as either word). */
export function nicheQuery(typed: string, nicheId: string): { q: string; keywords: string[] } {
  const keywords = topicKeywords(typed);
  const niche = NICHE_SEARCH[nicheId];
  if (!niche) return { q: keywords.join(" ") || "content creators", keywords };
  return { q: keywords.length ? `${keywords.join(" ")} ${niche.anchor}` : `${niche.anchor} trends`, keywords };
}

const escapeRe = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A result belongs when it mentions the niche (one of its terms) or the user's topic. Short words match whole words. */
export function belongsToNiche(text: string, nicheId: string, keywords: string[]): boolean {
  const niche = NICHE_SEARCH[nicheId];
  if (!niche) return true;
  const t = ` ${text.toLowerCase()} `;
  const has = (w: string) => (w.length <= 3 ? new RegExp(`(^|[^\\p{L}])${escapeRe(w)}($|[^\\p{L}])`, "u").test(t) : t.includes(w));
  return niche.terms.some(has) || keywords.some(has);
}
