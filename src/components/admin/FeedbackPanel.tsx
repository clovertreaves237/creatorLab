"use client";

import { useCallback, useEffect, useState } from "react";
import { Loader2, Send } from "lucide-react";
import { HELP_ARTICLES, HELP_FAQS } from "@/lib/help/articles";
import { DEFAULT_FAQS } from "@/lib/faq/shared";

type Item = {
  id: string;
  kind: string;
  message: string | null;
  rating: number | null;
  page: string | null;
  context: Record<string, any>;
  status: string;
  admin_reply: string | null;
  created_at: string;
  author?: { display_name?: string; username?: string } | null;
};

const STATUS_LABEL: Record<string, string> = { new: "New", in_progress: "In progress", resolved: "Resolved", closed: "Closed" };
const KIND_LABEL: Record<string, string> = { all: "All", bug: "Bugs", idea: "Ideas", question: "Questions", praise: "Praise", script: "Script thumbs-down" };
const REASON_LABEL: Record<string, string> = {
  too_long: "Too long",
  too_short: "Too short",
  wrong_tone: "Wrong tone",
  not_accurate: "Not accurate",
  not_my_niche: "Not my niche",
  repetitive: "Repetitive",
  other: "Other",
};
const topicTitle = (id: string) =>
  HELP_ARTICLES.find((a) => a.id === id)?.title || HELP_FAQS.find((f) => f.id === id)?.q || DEFAULT_FAQS.find((f) => `faq-${f.slug}` === id)?.question || id;

/**
 * Admin portal, "Feedback" tab (Phase 5): bugs, ideas, questions and praise from users, thumbs-down reasons on scripts,
 * average rating, and "Was this helpful?" votes per help topic. Set a status and reply; the reply reaches the user
 * under the bell and on the Help page. Everything is logged in the audit log.
 */
export function FeedbackPanel() {
  const [status, setStatus] = useState("new");
  const [kind, setKind] = useState("all");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await fetch(`/api/admin/feedback?status=${status}&kind=${kind}`, { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setData(null);
      setError(j.error || "Could not load feedback.");
      return;
    }
    setData(j);
  }, [status, kind]);
  useEffect(() => {
    load();
  }, [load]);

  const update = async (id: string, nextStatus: string, reply?: string) => {
    setBusy(id);
    const res = await fetch("/api/admin/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, status: nextStatus, reply }) });
    setBusy(null);
    if (res.ok) {
      setDrafts((d) => ({ ...d, [id]: "" }));
      load();
    } else {
      const j = await res.json().catch(() => ({}));
      setError(j.error || "Could not save.");
    }
  };

  const topics = Object.entries((data?.articles || {}) as Record<string, { yes: number; no: number }>).sort((a, b) => b[1].no - a[1].no);
  const reasons = Object.entries((data?.scriptReasons || {}) as Record<string, number>).sort((a, b) => b[1] - a[1]);

  return (
    <div className="space-y-6">
      <section className="sk-card space-y-4 p-6">
        <h3 className="font-bold text-ink">Feedback</h3>
        {error && <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{error}</p>}
        {data && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {["new", "in_progress", "resolved", "closed"].map((s) => (
              <div key={s} className="rounded-xl border-2 border-ink bg-white p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-pencil">{STATUS_LABEL[s]}</p>
                <p className="mt-1 text-2xl font-extrabold tabular-nums text-ink">{data.counts?.[s] ?? 0}</p>
              </div>
            ))}
          </div>
        )}
        {data?.averageRating && (
          <p className="text-sm text-ink">
            <span className="font-bold">Average rating:</span> {data.averageRating} / 5 from {data.ratings} rating{data.ratings === 1 ? "" : "s"}
          </p>
        )}
        {reasons.length > 0 && (
          <p className="text-sm text-ink">
            <span className="font-bold">Why scripts got a thumbs down:</span> {reasons.map(([r, n]) => `${REASON_LABEL[r] || r} ${n}`).join(" · ")}
          </p>
        )}
        {topics.length > 0 && (
          <details className="text-sm text-ink">
            <summary className="cursor-pointer font-bold">Help topics: was it helpful? (least helpful first)</summary>
            <ul className="mt-2 space-y-1">
              {topics.map(([id, v]) => (
                <li key={id}>
                  {topicTitle(id)}: {v.yes} yes, {v.no} no
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      <section className="sk-card p-6">
        <div className="flex flex-wrap gap-2">
          {Object.keys(STATUS_LABEL).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              aria-pressed={status === s}
              className={`min-h-[40px] rounded-xl px-4 text-xs font-bold ${status === s ? "bg-ink text-white" : "border-2 border-ink text-ink hover:bg-paper-deep"}`}
            >
              {STATUS_LABEL[s]}
            </button>
          ))}
          <label className="ml-auto text-xs font-bold text-ink">
            Kind{" "}
            <select className="sk-input ml-1 py-1 text-xs" value={kind} onChange={(e) => setKind(e.target.value)}>
              {Object.entries(KIND_LABEL).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>

        {!data ? (
          !error && <Loader2 className="mt-4 h-5 w-5 animate-spin text-pencil" />
        ) : data.feedback.length === 0 ? (
          <p className="mt-4 text-sm text-pencil">Nothing here.</p>
        ) : (
          <ul className="mt-4 space-y-4">
            {(data.feedback as Item[]).map((f) => (
              <li key={f.id} className="rounded-xl border-2 border-ink bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-pencil">
                  <span className="font-bold uppercase tracking-wide text-ink">{KIND_LABEL[f.kind] || f.kind}</span>
                  <span>
                    {f.author?.display_name || f.author?.username || "User"} · {new Date(f.created_at).toLocaleString()}
                    {f.page ? ` · ${f.page}` : ""}
                    {f.context?.device ? ` · ${f.context.device}` : ""}
                  </span>
                </div>
                {f.rating && <p className="mt-1 text-sm text-ink">Rating: {f.rating} / 5</p>}
                {f.message && <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink">{f.message}</p>}
                {f.kind === "script" && (
                  <p className="mt-1 text-sm text-ink">Reasons: {(f.context?.reasons || []).map((r: string) => REASON_LABEL[r] || r).join(", ") || "none given"}</p>
                )}
                {f.admin_reply && (
                  <p className="mt-2 rounded-lg bg-paper-deep p-2 text-sm text-ink">
                    <span className="font-bold">Your reply:</span> {f.admin_reply}
                  </p>
                )}
                {f.kind !== "script" && (
                  <label className="mt-3 block">
                    <span className="sr-only">Reply to this feedback</span>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={drafts[f.id] || ""}
                      onChange={(e) => setDrafts((d) => ({ ...d, [f.id]: e.target.value }))}
                      placeholder="Reply (goes to the user's notifications)"
                      className="sk-input w-full resize-none text-sm"
                      spellCheck
                    />
                  </label>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {f.kind !== "script" && (
                    <button
                      type="button"
                      disabled={busy === f.id || !(drafts[f.id] || "").trim()}
                      onClick={() => update(f.id, "resolved", drafts[f.id])}
                      className="sk-btn-ink flex min-h-[40px] items-center gap-1.5 px-3 text-xs disabled:opacity-40"
                    >
                      <Send className="h-3.5 w-3.5" /> Reply and resolve
                    </button>
                  )}
                  {Object.keys(STATUS_LABEL)
                    .filter((s) => s !== f.status)
                    .map((s) => (
                      <button key={s} type="button" disabled={busy === f.id} onClick={() => update(f.id, s)} className="sk-btn min-h-[40px] px-3 text-xs">
                        Mark {STATUS_LABEL[s].toLowerCase()}
                      </button>
                    ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
