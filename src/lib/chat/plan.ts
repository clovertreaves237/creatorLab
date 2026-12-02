/**
 * Pure helpers for long scripts (src/lib/chat/longform.ts): the outline's lengths and the timing marks.
 * No imports beyond config, so they can be unit tested with plain Node.
 */
import { clock } from "./config.ts";

export interface PlannedSection {
  name: string;
  purpose: string;
  seconds: number;
}

/** Makes the section lengths add up to the requested duration (hook kept short, close kept present). */
export function normalizePlan(raw: PlannedSection[], duration: number): PlannedSection[] {
  let sections = raw.filter((s) => s && s.name && Number(s.seconds) > 0).slice(0, 20);
  const minCount = Math.max(4, Math.min(8, Math.round(duration / 120)));
  if (sections.length < 3) {
    // Fallback plan if the AI gave nothing usable
    const body = Math.max(1, minCount - 3);
    sections = [
      { name: "Hook", purpose: "Grab attention in the first seconds with the strongest promise or surprise.", seconds: 15 },
      { name: "Context", purpose: "Why this matters to the viewer right now.", seconds: 45 },
      ...Array.from({ length: body }, (_, i) => ({ name: `Main point ${i + 1}`, purpose: "One key idea, explained with an example.", seconds: 120 })),
      { name: "Closing Call to Action", purpose: "Recap in one line and give one specific next step.", seconds: 30 },
    ];
  }
  const total = sections.reduce((a, s) => a + Number(s.seconds), 0) || 1;
  const scaled = sections.map((s) => ({ name: String(s.name).slice(0, 60), purpose: String(s.purpose || "").slice(0, 300), seconds: Math.max(5, Math.round((Number(s.seconds) / total) * duration)) }));
  // Hook: 5 to 20 seconds
  scaled[0].seconds = Math.min(20, Math.max(5, scaled[0].seconds));
  // Closing call to action: 20 to 45 seconds (a long close loses viewers)
  const last = scaled.length - 1;
  if (last > 0) scaled[last].seconds = Math.min(45, Math.max(20, scaled[last].seconds));
  // Make the total exact: spread the difference over the middle sections, a second at a time
  let diff = duration - scaled.reduce((a, s) => a + s.seconds, 0);
  const middle = scaled.length > 2 ? scaled.slice(1, -1) : scaled;
  for (let i = 0; diff !== 0 && i < 100_000; i++) {
    const s = middle[i % middle.length];
    const step = diff > 0 ? 1 : -1;
    if (step < 0 && s.seconds <= 5) continue;
    s.seconds += step;
    diff -= step;
  }
  return scaled;
}

/** "[m:ss - m:ss] Name:" headers from the plan. */
export function sectionMarks(plan: PlannedSection[]): string[] {
  let t = 0;
  return plan.map((s) => {
    const start = t;
    t += s.seconds;
    return `[${clock(start)} - ${clock(t)}] ${s.name}:`;
  });
}

