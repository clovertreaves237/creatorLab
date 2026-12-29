/**
 * One request per address at a time (redesign Phase 4). The header draws its desktop and phone parts together, so
 * the same GET (account, preferences, notifications) was sent twice on every page. A second caller now waits for the
 * request already on its way. Nothing is cached after it answers, so later refreshes are always fresh.
 */
type Result = { ok: boolean; status: number; json: any };
const inflight = new Map<string, Promise<Result>>();

export function sharedGetJson(url: string): Promise<Result> {
  const pending = inflight.get(url);
  if (pending) return pending;
  const p = fetch(url, { cache: "no-store" })
    .then(async (r) => ({ ok: r.ok, status: r.status, json: await r.json().catch(() => null) }))
    .finally(() => inflight.delete(url));
  inflight.set(url, p);
  return p;
}
