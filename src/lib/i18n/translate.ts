import type { Lang } from "./config";
import { FR, FR_PATTERNS } from "./fr.ts";

export type Vars = Record<string, string | number>;

/** Fills {name} placeholders. */
export function fill(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/**
 * Translates one English sentence. English (or a sentence with no French entry) is returned as is.
 * Placeholders like {count} are filled after translating, so the dictionary keeps them.
 */
export function translate(lang: Lang, text: string, vars?: Vars): string {
  if (lang === "fr") {
    const fr = FR[text];
    if (fr !== undefined) return fill(fr, vars); // "" is a deliberate translation (word not needed in French)
  }
  return fill(text, vars);
}

/**
 * For text that comes from the database (notifications, niche names): exact dictionary entry first, then the
 * patterns in FR_PATTERNS (e.g. "New creators in {niche}"), whose captured parts are translated too when possible.
 * Anything else (e.g. an announcement an admin wrote) is shown exactly as written.
 */
export function translateText(lang: Lang, text: string | null | undefined): string {
  if (!text) return "";
  if (lang !== "fr") return text;
  if (FR[text] !== undefined) return FR[text];
  for (const [re, template] of FR_PATTERNS) {
    const m = text.match(re);
    if (m) return template.replace(/\$(\d)/g, (_, i) => (m[Number(i)] ? FR[m[Number(i)]] || m[Number(i)] : ""));
  }
  return text;
}

/** Picks between a singular and plural English sentence by count, then translates it. */
export function plural(lang: Lang, count: number, one: string, many: string, vars?: Vars): string {
  // French uses the singular for 0 and 1; English only for 1
  const single = lang === "fr" ? count <= 1 : count === 1;
  return translate(lang, single ? one : many, { count, ...vars });
}
