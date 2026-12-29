# CreatorLab design system

The rules and building blocks for every screen. Started in the 2026-12 redesign (Phase 0). Short version: `CLAUDE.md`.
Gallery: `/design-system`, a team reference sheet with demo text, opens only on localhost (404 everywhere else). It is not a user page.

## Identity

CreatorLab keeps its sketchbook identity (the logo, ink black, the yellow highlighter, one blue accent, bold outlines)
and refines it: calmer, more spacious, fewer borders, one type scale, consistent radii and shadows.
What makes it different from YouTube and TikTok is the **learning layer**: every video says why it was chosen, what
to learn from it and what to do next. The learning layer is yellow and uses Gelasio italic.

Three bright themes (Sketchbook, Studio Clay, Signal Grid) change colour, type, shape and motion, never layout.
No dark mode (owner decision 2026-12-29).

## Tokens

| Group | Names | Where |
|---|---|---|
| Colour | `paper`, `paper-deep`, `white`, `ink`, `ink-soft`, `pencil`, `pencil-light`, `line`, `accent`, `score`, `danger`, `hl-yellow/sky/mint/peach/pink/tape` | `src/app/themes.css` (values per theme), `tailwind.config.ts` |
| Type | `text-caption` 12 · `text-small` 14 · `text-body` 16 · `text-title` 18 · `text-h3` 22 · `text-h2` 28 · `text-h1` 36 · `text-display` 48 | `tailwind.config.ts` |
| Radius | `rounded-control` (10 / Clay 14 / Signal 4), `rounded-card` (16 / 22 / 6), `rounded-media` (12 / 16 / 4) | `themes.css` |
| Shadow | `shadow-e1` (resting card), `shadow-e2` (sheets, windows, menus, hover). Neutral ink only | `themes.css` |
| Motion | `duration-1` 140 ms (hover, press), `duration-2` 220 ms (sheets, toasts), `ease-out`; all off with reduced motion | `themes.css`, `globals.css` |
| Spacing | 4px grid (Tailwind steps 1 = 4px) | |

Rules: body text never under 14px on phones; 12px only for badges and timestamps. Tap targets at least 44px.
No raw hex or stock Tailwind colours in components.

## Components (`src/components/ds`)

| Component | Use |
|---|---|
| `Button` | `primary` (one main action per view), `secondary` (outlined), `highlight` (learning layer), `ghost`. Sizes sm 36 / md 44 / lg 52. `loading` shows a spinner |
| `IconButton` | Square 44px icon button; `label` is required (spoken name and tooltip); `pressed` for toggles such as Save |
| `buttonClass()` | The same styles for links (`<Link className={buttonClass({ variant: "primary" })}>`) |
| `Card` | White surface, 1px line, `shadow-e1`; `interactive` lifts to `shadow-e2` on hover. Never nest cards |
| `Badge` | Platform, tag, status. Tones: neutral, ink, yellow, sky, mint, peach, pink, accent. Sentence case |
| `Avatar` | Photo or initials; sm 32 / md 40 / lg 56 |
| `Input`, `Textarea`, `Field` | `Field` wires label, hint and error (`aria-describedby`, `aria-invalid`) |
| `Segmented` | 2-4 exclusive views (Feed / Watch, YouTube / TikTok) |
| `Chips` | Filter chips that scroll sideways on phones (All, TikTok, YouTube, topics, Saved) |
| `Modal` | Centred window (rises from the bottom on phones) |
| `Sheet` | Bottom sheet on phones (swipe down to close), side panel from 768px; for comments, "Why this worked", share |
| `Menu` | Overflow "..." menu for rare actions (curator Edit / Delete) |
| `useToast()` | `toast("Link copied")`; tones success / info / error; one at a time, read by screen readers |
| `Skeleton` | Placeholder at the final size (no layout shift) |
| `EmptyState` | What happened + one way forward |

Every `Modal` and `Sheet` closes with the X, a tap outside, Escape and the phone's Back button (`useDismiss`), moves
focus inside when it opens and back when it closes. Header panels (bell, palette, menu, niche switcher) are not
sheets: they stay floating cards from the top.

## Older primitives

`.sk-*` classes and `src/components/ui/HandDrawn.tsx` stay for pages not yet redesigned and for the landing page.
Redesigned screens use `src/components/ds` only.

## Checking a screen

1. Open it in all three themes (header settings).
2. Widths 320, 344 (Z Fold cover), 360, 390, 820, 880 (Z Fold open), 1440, 1920: nothing overlaps, clips or scrolls
   sideways.
3. Keyboard only: every control reachable, focus visible.
4. Reduced motion on: nothing animates.

## Layout by screen width (redesign Phase 4)

| Width | Feed |
|---|---|
| 320-767px (phones, Z Fold cover 344) | 1 column; niche switcher in its own row under the header; filters stick under it |
| 768-1279px (tablet 820, Z Fold open 880) | 2 columns |
| 1280px+ (laptop, desktop) | 3 columns, page up to 1280px |

Data Saver (settings switch or the phone's "save data"): lighter thumbnails, nothing plays by itself, less loading ahead.
Checks: `npm run check:layout` and `npm run check:speed` (see Developer setup).

## App feel on phones and tablets (owner 2026-12-29)
Below 1024px the app pages have a bottom tab bar (Videos, Topics, Creator Engine, Profile), like a native app. The niche
switcher is on the feed itself, at the far right above Feed / Watch. No side panels.
