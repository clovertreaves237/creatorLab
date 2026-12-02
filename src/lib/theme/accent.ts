/**
 * Personal accent colour (Theme settings > Accent colour). Pure functions, safe in the browser and in tests.
 *
 * The accent is the colour of links, focus rings, active tabs, "Lab" in the logo and light tints (CLAUDE.md).
 * Each theme has its own accent; a user can pick another from the palette or any custom colour. Every colour must
 * stay readable on white (contrast 4.5:1 or more, WCAG AA); a custom colour that is too light is darkened until it is.
 * The palette has no purple/indigo/violet (design rule) and no neon.
 */
export const ACCENT_STORAGE_KEY = "creatorlab-accent";

export const ACCENTS = [
  { id: "#2563eb", name: "Blue" },
  { id: "#0369a1", name: "Ocean" },
  { id: "#0f766e", name: "Teal" },
  { id: "#047857", name: "Emerald" },
  { id: "#4d7c0f", name: "Olive" },
  { id: "#b45309", name: "Amber" },
  { id: "#c2410c", name: "Terracotta" },
  { id: "#be123c", name: "Crimson" },
  { id: "#be185d", name: "Rose" },
  { id: "#334155", name: "Graphite" },
] as const;

export const isHexColor = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v);

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  return `#${[r, g, b].map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("")}`;
}

function luminance([r, g, b]: [number, number, number]): number {
  const ch = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/** WCAG contrast ratio of a colour against white. */
export function contrastOnWhite(hex: string): number {
  return 1.05 / (luminance(hexToRgb(hex)) + 0.05);
}

export function darken(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex([r * (1 - amount), g * (1 - amount), b * (1 - amount)]);
}

/** Darkens a colour step by step until it reads well on white (target 4.6:1). Returns it unchanged if already fine. */
export function readableAccent(hex: string): { hex: string; adjusted: boolean } {
  let h = hex.toLowerCase();
  let adjusted = false;
  for (let i = 0; i < 40 && contrastOnWhite(h) < 4.6; i++) {
    h = darken(h, 0.06);
    adjusted = true;
  }
  return { hex: h, adjusted };
}

/** The CSS variables for an accent ("r g b" channels, like themes.css). */
export function accentVars(hex: string): { accent: string; hover: string } {
  return { accent: hexToRgb(hex).join(" "), hover: hexToRgb(darken(hex, 0.18)).join(" ") };
}

/** Applies (or with null removes) the personal accent on the page. */
export function applyAccent(hex: string | null) {
  const root = document.documentElement;
  if (!hex || !isHexColor(hex)) {
    root.style.removeProperty("--c-accent");
    root.style.removeProperty("--c-accent-hover");
    return;
  }
  const v = accentVars(hex);
  root.style.setProperty("--c-accent", v.accent);
  root.style.setProperty("--c-accent-hover", v.hover);
}

/** Inline, before first paint (added to THEME_BOOT_SCRIPT): applies the saved accent without a flash. */
export const ACCENT_BOOT_SNIPPET = `try{var a=localStorage.getItem("${ACCENT_STORAGE_KEY}");if(/^#[0-9a-f]{6}$/i.test(a||"")){var n=parseInt(a.slice(1),16),r=(n>>16)&255,g=(n>>8)&255,b=n&255,s=document.documentElement.style;s.setProperty("--c-accent",r+" "+g+" "+b);s.setProperty("--c-accent-hover",Math.round(r*.82)+" "+Math.round(g*.82)+" "+Math.round(b*.82));}}catch(e){}`;
