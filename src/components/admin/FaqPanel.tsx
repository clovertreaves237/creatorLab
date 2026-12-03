"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDown, ArrowUp, CheckCircle2, Eye, EyeOff, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { FAQ_LIMITS, FAQ_REVIEW_DAYS, needsReview, type Faq, type FaqPlacement } from "@/lib/faq/shared";

const PLACEMENT_LABEL: Record<FaqPlacement, string> = { landing: "Landing page", help: "Help Center", both: "Landing page + Help Center" };
type Draft = { id?: string; question: string; answer: string; question_fr: string; answer_fr: string; placement: FaqPlacement; published: boolean };
const EMPTY: Draft = { question: "", answer: "", question_fr: "", answer_fr: "", placement: "both", published: true };

const daysAgo = (iso: string) => Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

/**
 * Admin portal, "FAQ" tab: the questions and answers on the landing page and in the Help Center.
 * English is required, French optional (shown to French visitors when both fields are filled). Saving an edit or
 * pressing "Still true" records the check date; answers not checked for FAQ_REVIEW_DAYS are flagged.
 * Every change is in the audit log (database trigger).
 */
export function FaqPanel() {
  const [rows, setRows] = useState<Faq[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "landing" | "help" | "review">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/faqs", { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoadError(j.error || "Could not load the FAQ.");
      setRows([]);
      return;
    }
    setLoadError(null);
    setRows(j.faqs || []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const call = async (method: string, body: Record<string, unknown>, key: string, ok: string) => {
    setBusy(key);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/faqs", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not save.");
      setMessage({ ok: true, text: ok });
      await load();
      return true;
    } catch (e: any) {
      setMessage({ ok: false, text: e.message });
      return false;
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!draft) return;
    const done = await call(draft.id ? "PATCH" : "POST", { ...draft }, "save", draft.id ? "Saved. It is live and marked as checked today." : "Added.");
    if (done) setDraft(null);
  };

  const list = (rows || []).filter((f) =>
    filter === "all" ? true : filter === "review" ? needsReview(f) : f.placement === filter || f.placement === "both"
  );
  const staleCount = (rows || []).filter((f) => needsReview(f)).length;
  const validDraft =
    draft &&
    draft.question.trim().length >= 5 &&
    draft.answer.trim().length >= 5 &&
    Boolean(draft.question_fr.trim()) === Boolean(draft.answer_fr.trim());

  return (
    <div className="space-y-6">
      <section className="sk-card p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="font-bold text-ink">Frequently asked questions</h3>
            <p className="max-w-2xl text-sm text-pencil">
              These answers show on the landing page and in the Help Center. Keep them true: when something changes on the site, edit the answer here.
              Answers not checked for {FAQ_REVIEW_DAYS} days are flagged.
            </p>
          </div>
          <button type="button" onClick={() => setDraft({ ...EMPTY })} className="sk-btn-ink flex min-h-[44px] items-center gap-1.5 px-4 text-sm">
            <Plus className="h-4 w-4" /> Add a question
          </button>
        </div>
        {loadError && <p className="mt-3 rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{loadError} Until then the site shows the built-in answers.</p>}
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="Filter">
          {(
            [
              ["all", `All (${rows?.length ?? 0})`],
              ["landing", "Landing page"],
              ["help", "Help Center"],
              ["review", `Needs a check (${staleCount})`],
            ] as const
          ).map(([v, label]) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={filter === v}
              onClick={() => setFilter(v)}
              className={`min-h-[40px] rounded-xl border-2 border-ink px-3 text-xs font-bold ${filter === v ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {message && <p className={`mt-3 text-sm ${message.ok ? "text-score" : "text-red-700"}`}>{message.text}</p>}
      </section>

      {draft && (
        <section className="sk-card space-y-4 p-6" aria-label={draft.id ? "Edit answer" : "New answer"}>
          <h3 className="font-bold text-ink">{draft.id ? "Edit answer" : "New question"}</h3>
          <div className="grid gap-4 lg:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-pencil">English (required)</p>
              <label className="block text-xs font-bold text-ink">
                Question ({draft.question.trim().length}/{FAQ_LIMITS.question})
                <input className="sk-input mt-1 w-full" maxLength={FAQ_LIMITS.question} value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} />
              </label>
              <label className="block text-xs font-bold text-ink">
                Answer ({draft.answer.trim().length}/{FAQ_LIMITS.answer})
                <textarea className="sk-input mt-1 w-full resize-y" rows={5} maxLength={FAQ_LIMITS.answer} value={draft.answer} onChange={(e) => setDraft({ ...draft, answer: e.target.value })} />
              </label>
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold uppercase tracking-wide text-pencil">French (optional; both fields or none)</p>
              <label className="block text-xs font-bold text-ink">
                Question en français
                <input className="sk-input mt-1 w-full" maxLength={FAQ_LIMITS.question} value={draft.question_fr} onChange={(e) => setDraft({ ...draft, question_fr: e.target.value })} lang="fr" />
              </label>
              <label className="block text-xs font-bold text-ink">
                Réponse en français
                <textarea className="sk-input mt-1 w-full resize-y" rows={5} maxLength={FAQ_LIMITS.answer} value={draft.answer_fr} onChange={(e) => setDraft({ ...draft, answer_fr: e.target.value })} lang="fr" />
              </label>
              <p className="text-xs text-pencil">Without French, French visitors see the English answer.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-end gap-4">
            <label className="block text-xs font-bold text-ink">
              Shows on
              <select className="sk-input mt-1" value={draft.placement} onChange={(e) => setDraft({ ...draft, placement: e.target.value as FaqPlacement })}>
                <option value="both">Landing page + Help Center</option>
                <option value="landing">Landing page only</option>
                <option value="help">Help Center only</option>
              </select>
            </label>
            <label className="flex min-h-[44px] items-center gap-2 text-sm text-ink">
              <input type="checkbox" checked={draft.published} onChange={(e) => setDraft({ ...draft, published: e.target.checked })} className="h-4 w-4 accent-ink" />
              Published
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={save} disabled={!validDraft || busy === "save"} className="sk-btn-ink flex min-h-[44px] items-center gap-1.5 px-5 text-sm disabled:opacity-40">
              {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} {draft.id ? "Save" : "Add"}
            </button>
            <button type="button" onClick={() => setDraft(null)} className="sk-btn min-h-[44px] px-5 text-sm">
              Cancel
            </button>
          </div>
        </section>
      )}

      <section className="sk-card p-2 sm:p-4">
        {rows === null ? (
          <Loader2 className="m-4 h-5 w-5 animate-spin text-pencil" />
        ) : list.length === 0 ? (
          <p className="p-4 text-sm text-pencil">{filter === "review" ? "Every answer was checked recently." : "No questions here yet."}</p>
        ) : (
          <ol className="divide-y divide-line">
            {list.map((f) => {
              const stale = needsReview(f);
              const index = (rows || []).findIndex((x) => x.id === f.id);
              return (
                <li key={f.id} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <p className={`font-bold ${f.published ? "text-ink" : "text-pencil line-through"}`}>{f.question}</p>
                    <p className="line-clamp-2 text-sm text-pencil">{f.answer}</p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                      <span className="text-ink">{PLACEMENT_LABEL[f.placement]}</span>
                      {!f.published && <span className="font-bold text-ink">Hidden</span>}
                      <span className={f.question_fr ? "text-pencil" : "font-bold text-ink"}>{f.question_fr ? "FR ✓" : "No French yet"}</span>
                      <span className={stale ? "rounded bg-hl-yellow px-1.5 font-bold text-ink" : "text-pencil"}>
                        Checked {daysAgo(f.reviewed_at) === 0 ? "today" : `${daysAgo(f.reviewed_at)} days ago`}
                        {stale ? " · needs a check" : ""}
                      </span>
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-1">
                    <button type="button" title="Move up" aria-label="Move up" disabled={index <= 0 || Boolean(busy)} onClick={() => call("PATCH", { id: f.id, action: "move", direction: "up" }, f.id, "Moved.")} className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink disabled:opacity-30">
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button type="button" title="Move down" aria-label="Move down" disabled={index >= (rows || []).length - 1 || Boolean(busy)} onClick={() => call("PATCH", { id: f.id, action: "move", direction: "down" }, f.id, "Moved.")} className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink disabled:opacity-30">
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button type="button" onClick={() => call("PATCH", { id: f.id, action: "reviewed" }, f.id, "Marked as checked today.")} disabled={Boolean(busy)} className="flex min-h-[40px] items-center gap-1 rounded-lg border-2 border-ink px-2 text-xs font-bold" title="The answer is still true">
                      <CheckCircle2 className="h-4 w-4 text-score" /> Still true
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft({ id: f.id, question: f.question, answer: f.answer, question_fr: f.question_fr || "", answer_fr: f.answer_fr || "", placement: f.placement, published: f.published })
                      }
                      className="flex min-h-[40px] items-center gap-1 rounded-lg border-2 border-ink px-2 text-xs font-bold"
                    >
                      <Pencil className="h-4 w-4" /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => call("PATCH", { id: f.id, question: f.question, answer: f.answer, question_fr: f.question_fr, answer_fr: f.answer_fr, placement: f.placement, published: !f.published }, f.id, f.published ? "Hidden from the site." : "Published.")}
                      disabled={Boolean(busy)}
                      className="flex min-h-[40px] items-center gap-1 rounded-lg border-2 border-ink px-2 text-xs font-bold"
                    >
                      {f.published ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />} {f.published ? "Hide" : "Show"}
                    </button>
                    {confirmDelete === f.id ? (
                      <span className="flex items-center gap-1 text-xs">
                        <button type="button" onClick={() => call("DELETE", { id: f.id }, f.id, "Deleted.").then(() => setConfirmDelete(null))} className="min-h-[40px] rounded-lg bg-ink px-2 font-bold text-white">
                          Delete for good
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="min-h-[40px] rounded-lg border-2 border-ink px-2 font-bold">
                          Keep
                        </button>
                      </span>
                    ) : (
                      <button type="button" aria-label="Delete" title="Delete (hiding is usually better)" onClick={() => setConfirmDelete(f.id)} className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink text-ink">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>
    </div>
  );
}
