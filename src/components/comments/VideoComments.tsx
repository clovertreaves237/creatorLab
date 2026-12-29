"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { EyeOff, Eye, Flag, Loader2, MessageSquare, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { track } from "@/lib/activity/track";
import { getNicheById } from "@/lib/constants/niches";
import {
  COMMENT_MAX,
  COMMENT_TAGS,
  COMMENT_TAG_HINT,
  COMMENT_TAG_LABEL,
  REPORT_REASONS,
  REPORT_REASON_LABEL,
  timeAgo,
  validateComment,
  type CommentTag,
  type ReportReason,
  type ThreadComment,
} from "@/lib/comments/shared";

/** One highlighter colour per tag, so a thread can be scanned at a glance. */
const TAG_COLOUR: Record<CommentTag, string> = {
  hook: "bg-hl-yellow",
  structure: "bg-hl-sky",
  try: "bg-hl-mint",
  question: "bg-hl-peach",
};

interface VideoCommentsProps {
  videoId: string;
  nicheId: string;
  /** Called with the number of visible comments after each load (badge on the card). */
  onCount?: (count: number) => void;
}

/**
 * Tagged discussion under one curated video (video window).
 * Every comment says what it is about (Hook, Structure, Idea I'll try, Question) and the thread filters by tag,
 * so people find the useful part fast instead of scrolling chatter. Only people who saved the video's niche can
 * post; everyone signed in can read. Authors delete their own; anyone can report; curators and admins hide.
 */
export function VideoComments({ videoId, nicheId, onCount }: VideoCommentsProps) {
  const { t, tx } = useLanguage();
  const [comments, setComments] = useState<ThreadComment[] | null>(null);
  const [canComment, setCanComment] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [available, setAvailable] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [filter, setFilter] = useState<CommentTag | "all">("all");

  const [tag, setTag] = useState<CommentTag | null>(null);
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [busyId, setBusyId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  const niche = getNicheById(nicheId);
  const onCountRef = useRef(onCount);
  useEffect(() => {
    onCountRef.current = onCount;
  });

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/comments`, { cache: "no-store" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error);
      const list: ThreadComment[] = j.comments || [];
      setComments(list);
      setCanComment(Boolean(j.canComment));
      setIsStaff(Boolean(j.isStaff));
      setAvailable(j.available !== false);
      onCountRef.current?.(list.filter((c) => !c.hidden).length);
    } catch {
      setLoadError(true);
      setComments((c) => c ?? []);
    }
  }, [videoId]);

  useEffect(() => {
    setComments(null);
    setFilter("all");
    setTag(null);
    setBody("");
    setFormError(null);
    load();
  }, [load]);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const check = validateComment(tag, body);
    if (!check.ok) {
      setFormError(check.error);
      return;
    }
    setPosting(true);
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tag: check.tag, body: check.body }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not post. Please try again.");
      track("video_commented", { nicheId, target: videoId, metadata: { tag: check.tag } });
      setBody("");
      setTag(null);
      setFilter("all");
      await load();
    } catch (err: any) {
      setFormError(err?.message || "Could not post. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const act = async (id: string, request: () => Promise<Response>) => {
    setBusyId(id);
    setRowError(null);
    try {
      const res = await request();
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not save. Please try again.");
      await load();
      return true;
    } catch (err: any) {
      setRowError({ id, message: err?.message || "Could not save. Please try again." });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const remove = (id: string) =>
    act(id, () => fetch(`/api/comments/${id}`, { method: "DELETE" })).then(() => setConfirmDeleteId(null));
  const report = (id: string, reason: ReportReason) =>
    act(id, () =>
      fetch(`/api/comments/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "report", reason }) })
    ).then(() => setReportingId(null));
  const moderate = (id: string, hide: boolean) =>
    act(id, () =>
      fetch(`/api/comments/${id}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: hide ? "hide" : "show" }) })
    );

  const when = (iso: string) => {
    const a = timeAgo(iso);
    if (a.unit === "now") return t("just now");
    if (a.unit === "min") return t("{n} min ago", { n: a.n });
    if (a.unit === "h") return t("{n} h ago", { n: a.n });
    if (a.unit === "d") return t("{n} d ago", { n: a.n });
    return a.date;
  };

  const all = comments || [];
  const countFor = (k: CommentTag) => all.filter((c) => c.tag === k && !c.hidden).length;
  const visibleCount = all.filter((c) => !c.hidden).length;
  const shown = filter === "all" ? all : all.filter((c) => c.tag === filter);
  const left = COMMENT_MAX - body.trim().length;

  return (
    <section aria-labelledby={`comments-${videoId}`} className="border-t border-line pt-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h3 id={`comments-${videoId}`} className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-ink">
            <MessageSquare className="h-4 w-4" />
            <span>{t("Discussion")}</span>
            {comments && <span className="text-sm font-bold text-pencil tabular-nums">({visibleCount})</span>}
          </h3>
          <p className="mt-0.5 text-xs text-pencil">
            {t("Short, tagged notes from creators in {niche}. Keep it about this video.", { niche: tx(niche?.name || "") })}
          </p>
        </div>
      </div>

      {!available ? (
        <p className="rounded-xl border-2 border-dashed border-line px-4 py-5 text-center text-sm text-pencil">
          {t("Comments are being set up. Please try again later.")}
        </p>
      ) : (
        <>
          {/* Composer */}
          {comments === null ? null : canComment ? (
            <form onSubmit={post} className="mb-5 space-y-3">
              <fieldset>
                <legend className="mb-2 text-xs font-bold text-ink">{t("What is your comment about?")}</legend>
                <div className="flex flex-wrap gap-2">
                  {COMMENT_TAGS.map((k) => (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={tag === k}
                      onClick={() => {
                        setTag(k);
                        setFormError(null);
                      }}
                      className={`min-h-[36px] rounded-full border-2 border-ink px-3.5 text-xs font-bold transition-colors ${
                        tag === k ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper"
                      }`}
                    >
                      {t(COMMENT_TAG_LABEL[k])}
                    </button>
                  ))}
                </div>
                {tag && <p className="mt-1.5 text-[11px] text-pencil">{t(COMMENT_TAG_HINT[tag])}</p>}
              </fieldset>
              <div>
                <label htmlFor={`comment-body-${videoId}`} className="sr-only">
                  {t("Your comment")}
                </label>
                <textarea
                  id={`comment-body-${videoId}`}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  rows={3}
                  maxLength={COMMENT_MAX + 50}
                  placeholder={tag === "question" ? t("Ask the niche about this video...") : t("What did you notice in this video?")}
                  className="sk-input w-full resize-y text-sm"
                />
                <div className="mt-1 flex items-center justify-between gap-3">
                  <span className={`text-[11px] tabular-nums ${left < 0 ? "font-bold text-red-700" : "text-pencil"}`}>
                    {t("{n} characters left", { n: left })}
                  </span>
                  <button type="submit" disabled={posting} className="sk-btn-ink min-h-[40px] px-5 text-xs">
                    {posting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {t("Post")}
                  </button>
                </div>
                {formError && (
                  <p role="alert" className="mt-1.5 text-xs font-semibold text-red-700">
                    {t(formError)}
                  </p>
                )}
              </div>
            </form>
          ) : (
            <p className="mb-5 rounded-xl border-2 border-ink bg-paper px-4 py-3 text-xs text-ink">
              {t("Add {niche} to your niches to join this discussion.", { niche: tx(niche?.name || "") })}{" "}
              <Link href="/niches" className="font-bold text-accent underline underline-offset-2">
                {t("Manage niches")}
              </Link>
            </p>
          )}

          {/* Filter by tag */}
          {visibleCount > 0 && (
            <div className="sk-tabs mb-4 max-w-full overflow-x-auto" role="tablist" aria-label={t("Filter comments")}>
              <button role="tab" aria-selected={filter === "all"} data-active={filter === "all"} onClick={() => setFilter("all")} className="sk-tab whitespace-nowrap">
                {t("All")} <span className="tabular-nums">({visibleCount})</span>
              </button>
              {COMMENT_TAGS.map((k) => (
                <button
                  key={k}
                  role="tab"
                  aria-selected={filter === k}
                  data-active={filter === k}
                  onClick={() => setFilter(k)}
                  className="sk-tab whitespace-nowrap"
                >
                  {t(COMMENT_TAG_LABEL[k])} <span className="tabular-nums">({countFor(k)})</span>
                </button>
              ))}
            </div>
          )}

          {/* Thread */}
          {comments === null ? (
            <div className="flex items-center gap-2 py-6 text-sm text-pencil">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("Loading comments...")}
            </div>
          ) : loadError ? (
            <div className="flex flex-wrap items-center gap-3 py-4 text-sm text-pencil">
              <span>{t("We couldn't load the comments.")}</span>
              <button type="button" onClick={load} className="sk-btn px-3 py-1 text-xs">
                {t("Try again")}
              </button>
            </div>
          ) : shown.length === 0 ? (
            <p className="py-6 text-center text-sm text-pencil">
              {filter === "all"
                ? canComment
                  ? t("No comments yet. Start with the hook: what makes people stay?")
                  : t("No comments yet.")
                : t("No comments with this tag yet.")}
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {shown.map((c) => (
                <li key={c.id} className={`py-4 ${c.hidden ? "opacity-70" : ""}`}>
                  <div className="flex items-start gap-3">
                    <span
                      aria-hidden
                      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink bg-paper-deep text-xs font-black text-ink"
                    >
                      {c.author_avatar ? (
                        <img src={c.author_avatar} alt="" className="h-full w-full object-cover" />
                      ) : (
                        (c.author_name || "?").slice(0, 1).toUpperCase()
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-sm font-bold text-ink">{c.mine ? t("You") : c.author_name}</span>
                        {c.author_role === "staff" && (
                          <span className="rounded border border-ink px-1.5 text-[10px] font-bold uppercase text-ink">{t("Team")}</span>
                        )}
                        <span className={`rounded-full border border-ink px-2 py-0.5 text-[10px] font-bold text-ink ${TAG_COLOUR[c.tag]}`}>
                          {t(COMMENT_TAG_LABEL[c.tag])}
                        </span>
                        <span className="text-[11px] text-pencil">{when(c.created_at)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line break-words text-sm leading-relaxed text-ink">{c.body}</p>
                      {c.hidden && (
                        <p className="mt-1 text-[11px] font-semibold text-pencil">
                          {c.mine ? t("Hidden by the CreatorLab team. Only you can see it.") : t("Hidden. Only the team and the author see it.")}
                          {c.hidden_reason ? ` (${c.hidden_reason})` : ""}
                        </p>
                      )}
                      {isStaff && c.report_count > 0 && !c.hidden && (
                        <p className="mt-1 text-[11px] font-bold text-red-700">{t("Reported {n} times", { n: c.report_count })}</p>
                      )}

                      {/* Actions */}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] font-bold text-pencil">
                        {c.mine &&
                          (confirmDeleteId === c.id ? (
                            <span className="flex items-center gap-2">
                              <span>{t("Delete your comment?")}</span>
                              <button type="button" disabled={busyId === c.id} onClick={() => remove(c.id)} className="text-ink underline">
                                {t("Yes, delete")}
                              </button>
                              <button type="button" onClick={() => setConfirmDeleteId(null)} className="hover:text-ink">
                                {t("Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => setConfirmDeleteId(c.id)} className="flex min-h-[28px] items-center gap-1 hover:text-ink">
                              <Trash2 className="h-3 w-3" /> {t("Delete")}
                            </button>
                          ))}
                        {!c.mine &&
                          (c.reported_by_me ? (
                            <span>{t("Reported. Thank you.")}</span>
                          ) : reportingId === c.id ? (
                            <span className="flex flex-wrap items-center gap-2">
                              <span>{t("Why?")}</span>
                              {REPORT_REASONS.map((r) => (
                                <button
                                  key={r}
                                  type="button"
                                  disabled={busyId === c.id}
                                  onClick={() => report(c.id, r)}
                                  className="rounded-full border border-ink bg-white px-2 py-0.5 text-ink hover:bg-paper"
                                >
                                  {t(REPORT_REASON_LABEL[r])}
                                </button>
                              ))}
                              <button type="button" onClick={() => setReportingId(null)} className="hover:text-ink">
                                {t("Cancel")}
                              </button>
                            </span>
                          ) : (
                            <button type="button" onClick={() => setReportingId(c.id)} className="flex min-h-[28px] items-center gap-1 hover:text-ink">
                              <Flag className="h-3 w-3" /> {t("Report")}
                            </button>
                          ))}
                        {isStaff && (
                          <button
                            type="button"
                            disabled={busyId === c.id}
                            onClick={() => moderate(c.id, !c.hidden)}
                            className="flex min-h-[28px] items-center gap-1 hover:text-ink"
                          >
                            {c.hidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                            {c.hidden ? t("Show again") : t("Hide")}
                          </button>
                        )}
                        {busyId === c.id && <Loader2 className="h-3 w-3 animate-spin" />}
                      </div>
                      {rowError?.id === c.id && <p className="mt-1 text-[11px] text-red-700">{t(rowError.message)}</p>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
