/**
 * Video comments and sharing: pure helpers shared by the API routes and the UI (unit tested).
 *
 * Comments stay useful because each one is about ONE curated video and carries ONE tag that says what kind of
 * note it is. No links, no images, max 500 characters.
 */

export const COMMENT_TAGS = ["hook", "structure", "try", "question"] as const;
export type CommentTag = (typeof COMMENT_TAGS)[number];

/** English labels (translated in the UI with t()). */
export const COMMENT_TAG_LABEL: Record<CommentTag, string> = {
  hook: "Hook",
  structure: "Structure",
  try: "Idea I'll try",
  question: "Question",
};

/** One line under each tag in the composer, so people know what to write. */
export const COMMENT_TAG_HINT: Record<CommentTag, string> = {
  hook: "What grabs attention in the first seconds",
  structure: "How the video is built, step by step",
  try: "What you will copy in your own video",
  question: "Ask the niche about this video",
};

export const REPORT_REASONS = ["off_topic", "spam", "rude", "other"] as const;
export type ReportReason = (typeof REPORT_REASONS)[number];
export const REPORT_REASON_LABEL: Record<ReportReason, string> = {
  off_topic: "Not about this video",
  spam: "Spam or advertising",
  rude: "Rude or hurtful",
  other: "Something else",
};

export const COMMENT_MIN = 2;
export const COMMENT_MAX = 500;

export interface ThreadComment {
  id: string;
  /** Replies (migration 20) point at a top-level comment; null or missing = top-level */
  parent_id?: string | null;
  /** Replies have no tag */
  tag: CommentTag | null;
  body: string;
  created_at: string;
  edited_at?: string | null;
  hidden: boolean;
  hidden_reason: string | null;
  mine: boolean;
  reported_by_me: boolean;
  report_count: number;
  author_name: string;
  author_username: string | null;
  author_avatar: string | null;
  author_role: "staff" | "user";
}

export const isCommentTag = (v: unknown): v is CommentTag => typeof v === "string" && (COMMENT_TAGS as readonly string[]).includes(v);
export const isReportReason = (v: unknown): v is ReportReason => typeof v === "string" && (REPORT_REASONS as readonly string[]).includes(v);

/** Links are not allowed: the thread stays about the video, not a door to somewhere else. */
const LINK = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|io|co|me|ly|tv|app|link|xyz|info|biz)\b)/i;

/** Cleans comment text: invisible and control characters out, line breaks normalised, no long runs of one character. */
export function cleanCommentText(body: unknown): string {
  if (typeof body !== "string") return "";
  return body
    .replace(/[​-‏‪-‮⁠-⁤﻿]/g, "")
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/(.)\1{9,}/gu, "$1$1$1")
    .trim();
}

/** Checks the text only (replies and edits have no tag). Returns the cleaned body or the English error to show. */
export function validateCommentBody(body: unknown): { ok: true; body: string } | { ok: false; error: string } {
  const text = cleanCommentText(body);
  if (text.length < COMMENT_MIN) return { ok: false, error: "Write a few words first." };
  if (text.length > COMMENT_MAX) return { ok: false, error: "Keep it under 500 characters." };
  if (LINK.test(text)) return { ok: false, error: "Links are not allowed in comments. Keep it about this video." };
  return { ok: true, body: text };
}

/** Validates a new top-level comment (it needs a tag). */
export function validateComment(tag: unknown, body: unknown): { ok: true; tag: CommentTag; body: string } | { ok: false; error: string } {
  if (!isCommentTag(tag)) return { ok: false, error: "Pick what your comment is about." };
  const b = validateCommentBody(body);
  return b.ok ? { ok: true, tag, body: b.body } : b;
}

/** Video ids: YouTube (11 chars) or TikTok (digits); anything else is refused before reaching the database. */
export const isVideoId = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{6,40}$/.test(v);

/** The stable link people share (redesign Phase 3): /niches/<niche>/v/<id>. Opens for anyone, signed in or not. */
export function videoShareUrl(origin: string, nicheId: string, videoId: string): string {
  return `${origin.replace(/\/$/, "")}/niches/${encodeURIComponent(nicheId)}/v/${encodeURIComponent(videoId)}`;
}

/** WhatsApp share address (very common in Cameroon): opens WhatsApp with the text and the link ready to send. */
export function whatsappShareUrl(text: string, url: string): string {
  return `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`;
}

/** Short "3 min ago" style time, English (the UI translates the units). */
export function timeAgo(iso: string, now: number = Date.now()): { n: number; unit: "now" | "min" | "h" | "d" | "date"; date: string } {
  const then = new Date(iso).getTime();
  const s = Math.max(0, Math.floor((now - then) / 1000));
  const date = new Date(iso).toISOString().split("T")[0];
  if (s < 60) return { n: 0, unit: "now", date };
  if (s < 3600) return { n: Math.floor(s / 60), unit: "min", date };
  if (s < 86400) return { n: Math.floor(s / 3600), unit: "h", date };
  if (s < 86400 * 30) return { n: Math.floor(s / 86400), unit: "d", date };
  return { n: 0, unit: "date", date };
}

/** Error text when the database is not set up yet (migration 18 not applied). */
export const isMissingTable = (message: string | undefined) =>
  /video_comment|does not exist|schema cache|could not find the function/i.test(message || "");
