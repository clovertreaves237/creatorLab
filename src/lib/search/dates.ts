const DAY_MS = 24 * 60 * 60 * 1000;

/** "Today" / "Yesterday" / "N days ago" by calendar day (UTC, like the date shown next to it), not by 24-hour blocks. */
export function relative(publishedAt: string, now: number = Date.now()): string {
  const day = (t: number) => Math.floor(t / DAY_MS);
  const days = Math.max(0, day(now) - day(new Date(publishedAt).getTime()));
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : `${days} days ago`;
}
