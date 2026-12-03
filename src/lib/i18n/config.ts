/**
 * Site language (English / French). English text in the code is the source; French comes from the dictionary in
 * ./fr.ts, keyed by the English sentence. A sentence without a French entry falls back to English, so a missing
 * translation never breaks a page.
 *
 * The choice is stored in a cookie (read on the server, so pages render in the right language with no flash) and
 * mirrored in localStorage. First visit without a cookie: the browser's language decides (French phone -> French).
 */
export const LANGS = ["en", "fr"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";
export const LANG_COOKIE = "creatorlab-lang";
export const LANG_NAMES: Record<Lang, string> = { en: "English", fr: "Français" };

export const isLang = (v: unknown): v is Lang => v === "en" || v === "fr";

/** Picks the language from an Accept-Language header: French if French comes before English, else English. */
export function langFromAcceptLanguage(header: string | null | undefined): Lang {
  if (!header) return DEFAULT_LANG;
  const prefs = header
    .split(",")
    .map((part) => {
      const [tag, q] = part.trim().split(";q=");
      return { tag: tag.toLowerCase(), q: q ? Number(q) || 0 : 1 };
    })
    .sort((a, b) => b.q - a.q);
  for (const p of prefs) {
    if (p.tag.startsWith("fr")) return "fr";
    if (p.tag.startsWith("en")) return "en";
  }
  return DEFAULT_LANG;
}
