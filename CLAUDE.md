# CreatorLab — UI rules

CreatorLab's look is the **sketchbook identity, refined** (2026-12 redesign): the logo, ink black, the yellow
highlighter, one blue accent and bold confident outlines, but calmer, more spacious, fewer borders, one type scale,
consistent radii and shadows. Three bright site themes, chosen in the navbar settings (`src/app/themes.css`,
`src/lib/theme/themes.ts`): **Sketchbook** (default), **Studio Clay**, **Signal Grid**. No dark mode. Themes change
colours, type, shape and motion only, never page structure. Check new pages in every theme
(gallery: `/design-system`, local and preview builds only). Full guide: `docs/manuals/design-system.md`.

## Build from these, don't invent new styles
- **Components** (`src/components/ds`, import from `@/components/ds`) for all new and redesigned UI:
  `Button` / `IconButton` / `buttonClass` · `Card` · `Badge` · `Avatar` · `Input` / `Textarea` / `Field` ·
  `Segmented` · `Chips` · `Modal` · `Sheet` (bottom sheet on phones, side panel on wide screens) · `Menu`
  (overflow) · `useToast` · `Skeleton` · `EmptyState`.
- **Colour tokens** (`tailwind.config.ts`): `paper`, `paper-deep`, `white`, `ink`, `pencil`, `pencil-light`,
  `line`, `accent` (the single blue), `score` (green), `danger` (errors), `hl-yellow|sky|pink|mint|peach|tape`.
  Never use raw hex colours or Tailwind palette colours (red-700, amber-…) for new UI.
- **Type scale**: `text-caption` 12 · `text-small` 14 · `text-body` 16 · `text-title` 18 · `text-h3` 22 ·
  `text-h2` 28 · `text-h1` 36 · `text-display` 48. Body text never under 14px on phones; 12px only for badges
  and timestamps.
- **Shape / depth / motion**: `rounded-control` · `rounded-card` · `rounded-media`; `shadow-e1` · `shadow-e2`
  (neutral ink only); `duration-1` · `duration-2` · `ease-out`. 4px spacing grid.
- **Older primitives** (`src/app/globals.css`) stay for pages not yet redesigned and the landing page:
  `.sk-btn` · `.sk-btn-ink` · `.sk-card` · `.sk-pill` · `.sk-input` · `.sk-tabs` · `.hl-*` · `.sticky-note` ·
  `.tape-banner` · `.paper-grid`; React `src/components/ui/HandDrawn.tsx`. Brand: `Logo` / `LogoIcon`.

## Look
- Fonts: Archivo (`font-sans`, headings 800) for everything; Gelasio italic (`font-serif`) for the learning layer
  (curator notes, "why it's here") and quotes.
- Headings: big, tight, ink; highlight one word with `.hl-*`.
- Borders on a diet: the 2px ink outline is for buttons, selected states and inputs. Cards are white surfaces on
  paper with a 1px `line` and `shadow-e1`, never a heavy outline, never a card inside a card. Dividers 1px `line`.
- Active / selected = solid `ink` with white text. Yellow = the learning layer ("Why this worked", curator notes).
- Blue `accent` is for the brand ("Lab"), links and focus rings, plus light `accent/10` tints. Not for big fills.
- Tap targets 44px minimum. Generous spacing, lots of empty paper; nothing may scroll sideways at 320px.
- Header panels (bell, palette, menu, niche switcher) are floating cards dropping from the top. Content sheets
  (comments, "Why this worked", share) use `Sheet`. Every panel closes with X, tap outside, Escape and Back.

## Banned (AI-slop tells)
Gradients (bg or text) · glows / coloured shadows · blur orbs · glassmorphism / `backdrop-blur` ·
purple/indigo/violet · ✨ `Sparkles` icon · emoji in UI · neon dark dashboards · `hover:scale` bounce ·
`animate-pulse` decoration · static offset shadows on every element · cards nested in cards ·
mono-font micro labels · uppercase micro labels on cards · buzzword copy (seamless, unlock, supercharge, elevate,
synthesize, magic, award-winning) · fake testimonials, stats, counts, logos or prices. Use real CreatorLab facts
only (see `CreatorLab_SRS.docx`).
