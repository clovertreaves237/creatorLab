/**
 * SVG filters used by the hand-drawn outlines (.sk-btn, .sk-card...). A server component with no dependencies, so the
 * root layout no longer pulls the animation library (framer-motion, imported by HandDrawn.tsx) onto every page.
 */
export function HandDrawnFilters() {
  return (
    <svg className="fixed h-0 w-0 pointer-events-none" aria-hidden="true">
      <defs>
        <filter id="rough-paper">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="5" result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="2" />
        </filter>
        <filter id="pencil-texture">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" />
          <feColorMatrix type="saturate" values="0" />
          <feComposite operator="in" in2="SourceGraphic" />
        </filter>
      </defs>
    </svg>
  );
}
