"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2, Trash2 } from "lucide-react";
import { COMMENT_TAG_LABEL, REPORT_REASON_LABEL, type CommentTag, type ReportReason } from "@/lib/comments/shared";

type Row = {
  id: string;
  video_id: string;
  tag: CommentTag;
  body: string;
  created_at: string;
  hidden_at: string | null;
  hidden_reason: string | null;
  author?: { display_name?: string; username?: string } | null;
  video?: { title?: string } | null;
  reports?: { reason: ReportReason }[];
};

const VIEWS = [
  ["reported", "Reported"],
  ["hidden", "Hidden"],
  ["recent", "Latest"],
] as const;

/**
 * Admin portal, "Comments" tab: tagged comments people leave on curated videos.
 * Reported comments come first (most reported on top, with the reasons). Hide takes a comment out of the thread
 * (the author still sees it, marked hidden); Show again puts it back and clears its reports; Delete removes it.
 * Curators can hide and show from the video window too. Every hide / show is in the audit log.
 */
export function CommentsPanel() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>("reported");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setError(null);
    setRows(null);
    const res = await fetch(`/api/admin/comments?view=${view}`, { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(j.error || "Could not load comments.");
      setRows([]);
      return;
    }
    setRows(j.comments || []);
    setTotal(j.total || 0);
  }, [view]);
  useEffect(() => {
    load();
  }, [load]);

  const run = async (id: string, init: RequestInit) => {
    setBusy(id);
    setError(null);
    const res = await fetch(`/api/comments/${id}`, init);
    const j = await res.json().catch(() => ({}));
    setBusy(null);
    if (!res.ok) setError(j.error || "Could not save.");
    else load();
  };
  const moderate = (id: string, hide: boolean) =>
    run(id, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: hide ? "hide" : "show", reason: reasons[id] || null }) });

  return (
    <section className="sk-card space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-ink">Video comments</h3>
          <p className="text-xs text-pencil">{total} comments in all. Tagged notes people leave on curated videos.</p>
        </div>
        <div className="sk-tabs" role="tablist" aria-label="Which comments">
          {VIEWS.map(([id, label]) => (
            <button key={id} role="tab" aria-selected={view === id} data-active={view === id} onClick={() => setView(id)} className="sk-tab">
              {label}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{error}</p>}

      {rows === null ? (
        <Loader2 className="h-5 w-5 animate-spin text-pencil" />
      ) : rows.length === 0 ? (
        <p className="py-6 text-sm text-pencil">{view === "reported" ? "No reported comments. Nothing to do." : "Nothing here."}</p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {rows.map((c) => {
            const reportCounts = (c.reports || []).reduce<Record<string, number>>((acc, r) => ((acc[r.reason] = (acc[r.reason] || 0) + 1), acc), {});
            return (
              <li key={c.id} className="py-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-pencil">
                  <span className="rounded-full border border-ink px-2 py-0.5 text-[10px] font-bold text-ink">{COMMENT_TAG_LABEL[c.tag] || c.tag}</span>
                  <span className="font-bold text-ink">{c.author?.display_name || c.author?.username || "User"}</span>
                  <span>· {new Date(c.created_at).toLocaleString()}</span>
                  <span>
                    · on{" "}
                    <Link href={`/creators?video=${encodeURIComponent(c.video_id)}`} className="text-accent underline underline-offset-2">
                      {c.video?.title || c.video_id}
                    </Link>
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-[15px] text-ink">{c.body}</p>
                {(c.reports || []).length > 0 && (
                  <p className="mt-1 text-xs font-bold text-red-700">
                    Reported {c.reports!.length} time{c.reports!.length === 1 ? "" : "s"}:{" "}
                    {Object.entries(reportCounts)
                      .map(([r, n]) => `${REPORT_REASON_LABEL[r as ReportReason] || r} ${n}`)
                      .join(" · ")}
                  </p>
                )}
                {c.hidden_at && (
                  <p className="mt-1 text-xs text-pencil">
                    Hidden {new Date(c.hidden_at).toLocaleDateString()}
                    {c.hidden_reason ? `: ${c.hidden_reason}` : ""}
                  </p>
                )}
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  {!c.hidden_at && (
                    <input
                      value={reasons[c.id] || ""}
                      onChange={(e) => setReasons((r) => ({ ...r, [c.id]: e.target.value }))}
                      maxLength={200}
                      placeholder="Reason (optional, the author sees it)"
                      aria-label="Reason for hiding"
                      className="sk-input min-w-[14rem] flex-1 py-1.5 text-xs"
                    />
                  )}
                  <button type="button" disabled={busy === c.id} onClick={() => moderate(c.id, !c.hidden_at)} className="sk-btn min-h-[40px] px-3 text-xs">
                    {c.hidden_at ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                    {c.hidden_at ? "Show again" : "Hide"}
                  </button>
                  <button type="button" disabled={busy === c.id} onClick={() => run(c.id, { method: "DELETE" })} className="sk-btn min-h-[40px] px-3 text-xs">
                    <Trash2 className="h-3.5 w-3.5" /> Delete
                  </button>
                  {busy === c.id && <Loader2 className="h-4 w-4 animate-spin text-pencil" />}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
