"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CornerDownRight, EyeOff, Eye, Flag, Loader2, MessageSquare, Pencil, Trash2 } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { track } from "@/lib/activity/track";
import { getNicheById } from "@/lib/constants/niches";
import { Avatar, Button, Textarea, useToast } from "@/components/ds";
import {
  COMMENT_MAX,
  COMMENT_TAGS,
  COMMENT_TAG_HINT,
  COMMENT_TAG_LABEL,
  REPORT_REASONS,
  REPORT_REASON_LABEL,
  timeAgo,
  validateComment,
  validateCommentBody,
  type CommentTag,
  type ReportReason,
  type ThreadComment,
} from "@/lib/comments/shared";
import { cn } from "@/lib/utils";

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
 * Tagged discussion under one curated video (video window, comment sheet in the feed and in Watch mode).
 * Top-level comments say what they are about (Hook, Structure, Idea I'll try, Question) and the thread filters by
 * tag. Replies go one level deep. Authors edit ("edited") and delete their own; anyone reports; curators and admins
 * hide. Only people who saved the video's niche post; everyone signed in reads. The thread refreshes every 20 s while
 * open and when the tab comes back to the front.
 */
export function VideoComments({ videoId, nicheId, onCount }: VideoCommentsProps) {
  const { t, tx } = useLanguage();
  const toast = useToast();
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

  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyBody, setReplyBody] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [editBody, setEditBody] = useState("");

  const [busyId, setBusyId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [rowError, setRowError] = useState<{ id: string; message: string } | null>(null);

  const niche = getNicheById(nicheId);
  const onCountRef = useRef(onCount);
  useEffect(() => {
    onCountRef.current = onCount;
  });

  const load = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoadError(false);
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
        if (!quiet) {
          setLoadError(true);
          setComments((c) => c ?? []);
        }
      }
    },
    [videoId]
  );

  useEffect(() => {
    setComments(null);
    setFilter("all");
    setTag(null);
    setBody("");
    setFormError(null);
    setReplyTo(null);
    setEditing(null);
    load();
    // Near real time: refresh while open, and when the tab comes back to the front
    const timer = window.setInterval(() => document.visibilityState === "visible" && load(true), 20000);
    const onVisible = () => document.visibilityState === "visible" && load(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const send = async (payload: Record<string, unknown>) => {
    const res = await fetch(`/api/videos/${encodeURIComponent(videoId)}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(j.error || "Could not post. Please try again.");
  };

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const check = validateComment(tag, body);
    if (!check.ok) return setFormError(check.error);
    setPosting(true);
    try {
      await send({ tag: check.tag, body: check.body });
      track("video_commented", { nicheId, target: videoId, metadata: { tag: check.tag } });
      setBody("");
      setTag(null);
      setFilter("all");
      toast(t("Comment posted"));
      await load();
    } catch (err: any) {
      setFormError(err?.message || "Could not post. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const postReply = async (parentId: string) => {
    const check = validateCommentBody(replyBody);
    if (!check.ok) return setRowError({ id: parentId, message: check.error });
    setBusyId(parentId);
    setRowError(null);
    try {
      await send({ parent_id: parentId, body: check.body });
      track("video_commented", { nicheId, target: videoId, metadata: { reply: true } });
      setReplyTo(null);
      setReplyBody("");
      toast(t("Reply posted"));
      await load();
    } catch (err: any) {
      setRowError({ id: parentId, message: err?.message || "Could not post. Please try again." });
    } finally {
      setBusyId(null);
    }
  };

  const act = async (id: string, request: () => Promise<Response>, done?: string) => {
    setBusyId(id);
    setRowError(null);
    try {
      const res = await request();
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not save. Please try again.");
      if (done) toast(done);
      await load();
      return true;
    } catch (err: any) {
      setRowError({ id, message: err?.message || "Could not save. Please try again." });
      return false;
    } finally {
      setBusyId(null);
    }
  };
  const json = (method: string, data: unknown) => ({ method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });

  const remove = (id: string) => act(id, () => fetch(`/api/comments/${id}`, { method: "DELETE" }), t("Comment deleted")).then(() => setConfirmDeleteId(null));
  const report = (id: string, reason: ReportReason) =>
    act(id, () => fetch(`/api/comments/${id}`, json("POST", { action: "report", reason })), t("Reported. Thank you.")).then(() => setReportingId(null));
  const moderate = (id: string, hide: boolean) => act(id, () => fetch(`/api/comments/${id}`, json("POST", { action: hide ? "hide" : "show" })));
  const saveEdit = async (id: string) => {
    const check = validateCommentBody(editBody);
    if (!check.ok) return setRowError({ id, message: check.error });
    if (await act(id, () => fetch(`/api/comments/${id}`, json("PATCH", { body: check.body })), t("Comment updated"))) setEditing(null);
  };

  const when = (iso: string) => {
    const a = timeAgo(iso);
    if (a.unit === "now") return t("just now");
    if (a.unit === "min") return t("{n} min ago", { n: a.n });
    if (a.unit === "h") return t("{n} h ago", { n: a.n });
    if (a.unit === "d") return t("{n} d ago", { n: a.n });
    return a.date;
  };

  const all = comments || [];
  const topLevel = all.filter((c) => !c.parent_id);
  const repliesOf = (id: string) => all.filter((c) => c.parent_id === id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const countFor = (k: CommentTag) => topLevel.filter((c) => c.tag === k && !c.hidden).length;
  const visibleCount = all.filter((c) => !c.hidden).length;
  const shown = filter === "all" ? topLevel : topLevel.filter((c) => c.tag === filter);
  const left = COMMENT_MAX - body.trim().length;

  const renderComment = (c: ThreadComment, isReply: boolean) => (
    <div className={cn("flex items-start gap-3", c.hidden && "opacity-70")}>
      <Avatar name={c.author_name || "?"} src={c.author_avatar} size={isReply ? "sm" : "md"} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-small font-bold text-ink">{c.mine ? t("You") : c.author_name}</span>
          {c.author_role === "staff" && <span className="rounded-full bg-ink px-2 text-caption font-bold text-white">{t("Team")}</span>}
          {c.tag && <span className={cn("rounded-full px-2 py-0.5 text-caption font-bold text-ink", TAG_COLOUR[c.tag])}>{t(COMMENT_TAG_LABEL[c.tag])}</span>}
          <span className="text-caption text-pencil">
            {when(c.created_at)}
            {c.edited_at ? ` · ${t("edited")}` : ""}
          </span>
        </div>

        {editing === c.id ? (
          <div className="mt-2 space-y-2">
            <label htmlFor={`edit-${c.id}`} className="sr-only">
              {t("Edit your comment")}
            </label>
            <Textarea id={`edit-${c.id}`} value={editBody} onChange={(e) => setEditBody(e.target.value)} rows={3} maxLength={COMMENT_MAX + 50} />
            <div className="flex gap-2">
              <Button variant="primary" size="sm" loading={busyId === c.id} onClick={() => saveEdit(c.id)}>
                {t("Save")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                {t("Cancel")}
              </Button>
            </div>
          </div>
        ) : (
          <p className="mt-1 whitespace-pre-line text-body leading-relaxed text-ink [overflow-wrap:anywhere]">{c.body}</p>
        )}

        {c.hidden && (
          <p className="mt-1 text-caption font-semibold text-pencil">
            {c.mine ? t("Hidden by the CreatorLab team. Only you can see it.") : t("Hidden. Only the team and the author see it.")}
            {c.hidden_reason ? ` (${c.hidden_reason})` : ""}
          </p>
        )}
        {isStaff && c.report_count > 0 && !c.hidden && <p className="mt-1 text-caption font-bold text-danger">{t("Reported {n} times", { n: c.report_count })}</p>}

        {/* Actions */}
        <div className="mt-1 flex flex-wrap items-center gap-x-1 text-small font-semibold text-pencil">
          {!isReply && canComment && (
            <ActionLink
              onClick={() => {
                setReplyTo(replyTo === c.id ? null : c.id);
                setReplyBody("");
              }}
              icon={<CornerDownRight className="h-3.5 w-3.5" />}
            >
              {t("Reply")}
            </ActionLink>
          )}
          {c.mine && editing !== c.id && (
            <ActionLink
              onClick={() => {
                setEditing(c.id);
                setEditBody(c.body);
              }}
              icon={<Pencil className="h-3.5 w-3.5" />}
            >
              {t("Edit")}
            </ActionLink>
          )}
          {c.mine &&
            (confirmDeleteId === c.id ? (
              <span className="flex items-center gap-1">
                <span className="px-1">{t("Delete your comment?")}</span>
                <ActionLink onClick={() => remove(c.id)}>{t("Yes, delete")}</ActionLink>
                <ActionLink onClick={() => setConfirmDeleteId(null)}>{t("Cancel")}</ActionLink>
              </span>
            ) : (
              <ActionLink onClick={() => setConfirmDeleteId(c.id)} icon={<Trash2 className="h-3.5 w-3.5" />}>
                {t("Delete")}
              </ActionLink>
            ))}
          {!c.mine &&
            (c.reported_by_me ? (
              <span className="px-2">{t("Reported. Thank you.")}</span>
            ) : reportingId === c.id ? (
              <span className="flex flex-wrap items-center gap-1.5 py-1">
                <span className="px-1">{t("Why?")}</span>
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    disabled={busyId === c.id}
                    onClick={() => report(c.id, r)}
                    className="min-h-[36px] rounded-full border border-line bg-white px-3 text-caption font-bold text-ink hover:border-ink"
                  >
                    {t(REPORT_REASON_LABEL[r])}
                  </button>
                ))}
                <ActionLink onClick={() => setReportingId(null)}>{t("Cancel")}</ActionLink>
              </span>
            ) : (
              <ActionLink onClick={() => setReportingId(c.id)} icon={<Flag className="h-3.5 w-3.5" />}>
                {t("Report")}
              </ActionLink>
            ))}
          {isStaff && (
            <ActionLink onClick={() => moderate(c.id, !c.hidden)} icon={c.hidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}>
              {c.hidden ? t("Show again") : t("Hide")}
            </ActionLink>
          )}
          {busyId === c.id && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
        </div>
        {rowError?.id === c.id && <p className="mt-1 text-caption font-semibold text-danger">{t(rowError.message)}</p>}

        {/* Reply composer (one level) */}
        {replyTo === c.id && (
          <div className="mt-2 space-y-2">
            <label htmlFor={`reply-${c.id}`} className="sr-only">
              {t("Your reply")}
            </label>
            <Textarea
              id={`reply-${c.id}`}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              rows={2}
              maxLength={COMMENT_MAX + 50}
              placeholder={t("Write a reply...")}
            />
            <div className="flex gap-2">
              <Button variant="primary" size="sm" loading={busyId === c.id} onClick={() => postReply(c.id)}>
                {t("Reply")}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setReplyTo(null)}>
                {t("Cancel")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <section aria-labelledby={`comments-${videoId}`} className="border-t border-line pt-6">
      <div className="mb-4">
        <h3 id={`comments-${videoId}`} className="flex items-center gap-2 text-title text-ink">
          <MessageSquare className="h-5 w-5" />
          <span>{t("Discussion")}</span>
          {comments && <span className="text-small font-bold text-pencil tabular-nums">({visibleCount})</span>}
        </h3>
        <p className="mt-0.5 text-small text-pencil">{t("Short, tagged notes from creators in {niche}. Keep it about this video.", { niche: tx(niche?.name || "") })}</p>
      </div>

      {!available ? (
        <p className="rounded-card bg-paper-deep px-4 py-5 text-center text-small text-pencil">{t("Comments are being set up. Please try again later.")}</p>
      ) : (
        <>
          {/* Composer */}
          {comments === null ? null : canComment ? (
            <form onSubmit={post} className="mb-5 space-y-3">
              <fieldset>
                <legend className="mb-2 text-small font-bold text-ink">{t("What is your comment about?")}</legend>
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
                      className={cn(
                        "min-h-[40px] rounded-full border-2 px-3.5 text-small font-bold transition-colors duration-1",
                        tag === k ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
                      )}
                    >
                      {t(COMMENT_TAG_LABEL[k])}
                    </button>
                  ))}
                </div>
                {tag && <p className="mt-1.5 text-caption text-pencil">{t(COMMENT_TAG_HINT[tag])}</p>}
              </fieldset>
              <div>
                <label htmlFor={`comment-body-${videoId}`} className="sr-only">
                  {t("Your comment")}
                </label>
                <Textarea
                  id={`comment-body-${videoId}`}
                  value={body}
                  onChange={(e) => {
                    setBody(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  rows={3}
                  maxLength={COMMENT_MAX + 50}
                  placeholder={tag === "question" ? t("Ask the niche about this video...") : t("What did you notice in this video?")}
                />
                <div className="mt-1.5 flex items-center justify-between gap-3">
                  <span className={cn("text-caption tabular-nums", left < 0 ? "font-bold text-danger" : "text-pencil")}>{t("{n} characters left", { n: left })}</span>
                  <Button type="submit" variant="primary" size="sm" loading={posting}>
                    {t("Post")}
                  </Button>
                </div>
                {formError && (
                  <p role="alert" className="mt-1.5 text-small font-semibold text-danger">
                    {t(formError)}
                  </p>
                )}
              </div>
            </form>
          ) : (
            <p className="mb-5 rounded-card bg-paper-deep px-4 py-3 text-small text-ink">
              {t("Add {niche} to your niches to join this discussion.", { niche: tx(niche?.name || "") })}{" "}
              <Link href="/niches?change=1" className="font-bold text-accent underline underline-offset-2">
                {t("Manage niches")}
              </Link>
            </p>
          )}

          {/* Filter by tag */}
          {topLevel.some((c) => !c.hidden) && (
            <div className="-mx-1 mb-4 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="toolbar" aria-label={t("Filter comments")}>
              {(["all", ...COMMENT_TAGS] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={filter === k}
                  onClick={() => setFilter(k)}
                  className={cn(
                    "inline-flex h-9 shrink-0 items-center gap-1 rounded-full border-2 px-3 text-small font-bold",
                    filter === k ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"
                  )}
                >
                  {k === "all" ? t("All") : t(COMMENT_TAG_LABEL[k])}{" "}
                  <span className="tabular-nums opacity-70">{k === "all" ? topLevel.filter((c) => !c.hidden).length : countFor(k)}</span>
                </button>
              ))}
            </div>
          )}

          {/* Thread */}
          {comments === null ? (
            <div className="flex items-center gap-2 py-6 text-small text-pencil">
              <Loader2 className="h-4 w-4 animate-spin" /> {t("Loading comments...")}
            </div>
          ) : loadError ? (
            <div className="flex flex-wrap items-center gap-3 py-4 text-small text-pencil">
              <span>{t("We couldn't load the comments.")}</span>
              <Button size="sm" onClick={() => load()}>
                {t("Try again")}
              </Button>
            </div>
          ) : shown.length === 0 ? (
            <div className="rounded-card bg-paper-deep/60 px-4 py-8 text-center">
              <MessageSquare className="mx-auto mb-2 h-6 w-6 text-pencil" />
              <p className="text-body font-semibold text-ink">
                {filter === "all"
                  ? canComment
                    ? t("No comments yet. Start with the hook: what makes people stay?")
                    : t("No comments yet.")
                  : t("No comments with this tag yet.")}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {shown.map((c) => {
                const replies = repliesOf(c.id);
                return (
                  <li key={c.id} className="py-4">
                    {renderComment(c, false)}
                    {replies.length > 0 && (
                      <ul className="ml-12 mt-3 space-y-3 border-l-2 border-line pl-4">
                        {replies.map((r) => (
                          <li key={r.id}>{renderComment(r, true)}</li>
                        ))}
                      </ul>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

function ActionLink({ onClick, icon, children }: { onClick: () => void; icon?: React.ReactNode; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-[36px] items-center gap-1 rounded-control px-2 hover:bg-ink/[0.06] hover:text-ink">
      {icon}
      {children}
    </button>
  );
}
