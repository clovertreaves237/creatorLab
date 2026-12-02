"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Download, Loader2, RefreshCw, Trash2, X } from "lucide-react";
import { getNicheById } from "@/lib/constants/niches";

type Example = {
  id: string;
  niche_id: string;
  title: string;
  prompt: string | null;
  content: string;
  duration_seconds: number | null;
  signals: { up?: boolean; copied?: boolean };
  status: "pending" | "approved" | "rejected";
  review_note: string | null;
  created_at: string;
};

/**
 * Admin portal, "Learning" tab (Phase 4): usage volume, ratings, consent, the review queue and the curated library.
 * Only approved examples are used by the Creator Engine (as style references). Content is anonymized and comes only
 * from users who opted in; who wrote it is never shown.
 */
export function LearningPanel() {
  const [status, setStatus] = useState<"pending" | "approved" | "rejected">("pending");
  const [days, setDays] = useState(30);
  const [data, setData] = useState<{ overview: any; examples: Example[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; title: string; content: string; note: string } | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch(`/api/admin/learning?status=${status}&days=${days}`, { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setData(null);
      setError(j.error || "Could not load.");
      return;
    }
    setData(j);
  }, [status, days]);
  useEffect(() => {
    load();
  }, [load]);

  const post = async (body: object, key: string) => {
    setBusy(key);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/learning", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Failed.");
      return j;
    } catch (e: any) {
      setNotice(e.message);
      return null;
    } finally {
      setBusy(null);
    }
  };

  const o = data?.overview || {};
  const stat = (label: string, value: any) => (
    <div className="rounded-xl border-2 border-ink bg-white p-3">
      <p className="text-[11px] font-bold uppercase tracking-wide text-pencil">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums text-ink">{value ?? "-"}</p>
    </div>
  );

  return (
    <div className="space-y-6">
      <section className="sk-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-ink">Learning from usage</h3>
            <p className="text-sm text-pencil">Nothing retrains a model. Approved examples guide new scripts in their niche as style references.</p>
          </div>
          <label className="text-xs font-bold text-ink">
            Period{" "}
            <select className="sk-input ml-1 py-1 text-xs" value={days} onChange={(e) => setDays(Number(e.target.value))}>
              {[7, 30, 90, 365].map((d) => (
                <option key={d} value={d}>
                  last {d} days
                </option>
              ))}
            </select>
          </label>
        </div>
        {error ? (
          <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{error}</p>
        ) : !data ? (
          <Loader2 className="h-5 w-5 animate-spin text-pencil" />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {stat("Scripts written", o.scripts)}
              {stat("Chats started", o.chats)}
              {stat("Thumbs up", o.thumbs_up)}
              {stat("Thumbs down", o.thumbs_down)}
              {stat("Copied", o.copied)}
              {stat("Users opted in", `${o.opted_in ?? 0} / ${o.users ?? 0}`)}
              {stat("Waiting for review", o.examples?.pending ?? 0)}
              {stat("Approved examples", o.examples?.approved ?? 0)}
            </div>
            {o.scripts_by_niche && Object.keys(o.scripts_by_niche).length > 0 && (
              <p className="text-sm text-ink">
                <span className="font-bold">Scripts by niche:</span>{" "}
                {Object.entries(o.scripts_by_niche)
                  .map(([n, c]) => `${getNicheById(n)?.name || n} ${c}`)
                  .join(" · ")}
              </p>
            )}
          </>
        )}
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          <button
            type="button"
            disabled={busy === "collect"}
            onClick={async () => {
              const j = await post({ action: "collect", days }, "collect");
              if (j) {
                setNotice(`${j.added} script${j.added === 1 ? "" : "s"} added or updated in the review queue.`);
                load();
              }
            }}
            className="sk-btn-ink flex min-h-[44px] items-center gap-1.5 px-4 text-sm"
          >
            {busy === "collect" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Collect now
          </button>
          {(["pending", "approved", "all"] as const).map((s) => (
            <a key={s} href={`/api/admin/learning/export?status=${s}`} className="sk-btn flex min-h-[44px] items-center gap-1.5 px-4 text-sm">
              <Download className="h-4 w-4" /> {s === "all" ? "All" : s === "pending" ? "Waiting" : "Approved"} (.jsonl)
            </a>
          ))}
        </div>
        <p className="text-xs text-pencil">
          The collector also runs every Monday at 03:00 UTC (if scheduled jobs are on in Supabase). It only takes scripts from users who opted in and that
          they marked good or copied; names, emails and phone numbers are replaced first.
        </p>
        {notice && (
          <p role="status" className="text-sm text-ink">
            {notice}
          </p>
        )}
      </section>

      <section className="sk-card p-6">
        <div className="sk-tabs mb-4 flex flex-wrap gap-2" role="tablist">
          {(["pending", "approved", "rejected"] as const).map((s) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={status === s}
              data-active={status === s}
              onClick={() => setStatus(s)}
              className={`sk-tab min-h-[40px] rounded-xl px-4 text-xs font-bold ${status === s ? "bg-ink text-white" : "text-pencil hover:text-ink"}`}
            >
              {s === "pending" ? "Waiting for review" : s === "approved" ? "Approved (library)" : "Rejected"}
            </button>
          ))}
        </div>
        {!data ? null : data.examples.length === 0 ? (
          <p className="text-sm text-pencil">
            {status === "pending" ? "Nothing waiting. Press Collect now, or wait for opted-in users to rate or copy scripts." : "None yet."}
          </p>
        ) : (
          <ul className="space-y-4">
            {data.examples.map((e) => (
              <li key={e.id} className="rounded-xl border-2 border-ink bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-ink">{e.title}</p>
                  <p className="text-xs text-pencil">
                    {getNicheById(e.niche_id)?.name || e.niche_id}
                    {e.duration_seconds ? ` · ${e.duration_seconds}s` : ""} · {e.signals?.up ? "thumbs up" : ""}
                    {e.signals?.up && e.signals?.copied ? " + " : ""}
                    {e.signals?.copied ? "copied" : ""} · {new Date(e.created_at).toLocaleDateString()}
                  </p>
                </div>
                {e.prompt && <p className="mt-1 text-xs text-pencil">Request: {e.prompt.slice(0, 240)}</p>}
                {editing?.id === e.id ? (
                  <div className="mt-2 space-y-2">
                    <input className="sk-input w-full text-sm" value={editing.title} onChange={(ev) => setEditing({ ...editing, title: ev.target.value })} aria-label="Title" />
                    <textarea className="sk-input w-full text-sm" rows={10} value={editing.content} onChange={(ev) => setEditing({ ...editing, content: ev.target.value })} aria-label="Script" />
                    <input className="sk-input w-full text-sm" placeholder="Review note (optional)" value={editing.note} onChange={(ev) => setEditing({ ...editing, note: ev.target.value })} aria-label="Review note" />
                  </div>
                ) : (
                  <pre className="mt-2 max-h-56 overflow-y-auto whitespace-pre-wrap rounded-lg bg-paper-deep p-3 font-sans text-sm text-ink">{e.content}</pre>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  {editing?.id === e.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busy === e.id}
                        onClick={async () => {
                          if (await post({ action: "review", id: e.id, status: "approved", content: editing.content, title: editing.title, note: editing.note }, e.id)) {
                            setEditing(null);
                            load();
                          }
                        }}
                        className="sk-btn-ink flex min-h-[40px] items-center gap-1.5 px-3 text-xs"
                      >
                        <Check className="h-4 w-4" /> Save and approve
                      </button>
                      <button type="button" onClick={() => setEditing(null)} className="sk-btn min-h-[40px] px-3 text-xs">
                        Cancel
                      </button>
                    </>
                  ) : (
                    <>
                      {e.status !== "approved" && (
                        <button
                          type="button"
                          disabled={busy === e.id}
                          onClick={async () => (await post({ action: "review", id: e.id, status: "approved" }, e.id)) && load()}
                          className="sk-btn-ink flex min-h-[40px] items-center gap-1.5 px-3 text-xs"
                        >
                          <Check className="h-4 w-4" /> Approve
                        </button>
                      )}
                      <button type="button" onClick={() => setEditing({ id: e.id, title: e.title, content: e.content, note: e.review_note || "" })} className="sk-btn min-h-[40px] px-3 text-xs">
                        Edit
                      </button>
                      {e.status !== "rejected" && (
                        <button
                          type="button"
                          disabled={busy === e.id}
                          onClick={async () => (await post({ action: "review", id: e.id, status: "rejected" }, e.id)) && load()}
                          className="sk-btn flex min-h-[40px] items-center gap-1.5 px-3 text-xs"
                        >
                          <X className="h-4 w-4" /> Reject
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busy === e.id}
                        onClick={async () => (await post({ action: "delete", id: e.id }, e.id)) && load()}
                        className="sk-btn-ghost flex min-h-[40px] items-center gap-1.5 px-3 text-xs text-red-700"
                      >
                        <Trash2 className="h-4 w-4" /> Delete
                      </button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
