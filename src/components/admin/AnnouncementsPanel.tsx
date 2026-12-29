"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, Loader2, Megaphone } from "lucide-react";
import { ALLOWED_NICHES, getNicheById } from "@/lib/constants/niches";

type Row = {
  id: string;
  title: string;
  body: string;
  link: string | null;
  audience: string;
  published_at: string;
  notified: number;
  read_count: number;
  push_sent: number;
  push_failed: number;
};

const audienceName = (a: string) => (a === "all" ? "Everyone" : a === "curators" ? "Curators" : a === "admins" ? "Admins" : `${getNicheById(a)?.name || a} followers`);

/**
 * Admin portal, "Announcements" tab (Phase 6): publish a "What's new" entry (title, short description, link to the
 * feature). Every targeted user gets it under the bell (read/unread tracked per user); optionally also as a phone
 * notification for users who switched that on. Never sent automatically (not on GitHub pushes). Audited.
 */
/** Pages an announcement can open (picked from a list, so no one has to type a path). */
const LINK_PAGES: { value: string; label: string }[] = [
  { value: "", label: "What's new page (default)" },
  { value: "/niches", label: "Videos (the user's niche feed: outlier videos, Why this worked, pen icon)" },
  { value: "/script-generator", label: "Creator Engine" },
  { value: "/niches", label: "Niches" },
  { value: "/search", label: "Topic search" },
  { value: "/profile", label: "Profile" },
  { value: "/help", label: "Help Center" },
];
const OTHER = "__other__";

/** What still stops Publish, in plain words (the button used to just stay grey). */
export function publishProblems(title: string, body: string, link: string): string[] {
  const out: string[] = [];
  const t = title.trim().length;
  const b = body.trim().length;
  const l = link.trim();
  if (t < 3) out.push("Add a title (at least 3 characters).");
  if (t > 100) out.push("Shorten the title to 100 characters.");
  if (b < 3) out.push("Add a short description (at least 3 characters).");
  if (b > 300) out.push("Shorten the description to 300 characters.");
  if (l && /\s/.test(l)) out.push("The link cannot contain spaces. Pick a page from the list, or leave it empty for the What's new page.");
  else if (l && !/^\/\S*$|^https:\/\/\S+$/.test(l)) out.push("The link must start with / (a CreatorLab page) or https://.");
  return out;
}

export function AnnouncementsPanel() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [link, setLink] = useState("");
  const [audience, setAudience] = useState("all");
  const [push, setPush] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [pushReady, setPushReady] = useState(false);
  const [pushMissing, setPushMissing] = useState<string[]>([]);
  const [linkChoice, setLinkChoice] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/announcements", { cache: "no-store" });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) {
      setLoadError(j.error || "Could not load announcements.");
      setRows([]);
      return;
    }
    setLoadError(null);
    setRows(j.announcements || []);
    setPushReady(Boolean(j.pushConfigured));
    setPushMissing(Array.isArray(j.pushMissing) ? j.pushMissing : []);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const problems = publishProblems(title, body, link);
  const valid = problems.length === 0;

  const publish = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/admin/announcements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, link: link.trim() || null, audience, push }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not publish.");
      setMessage({
        ok: true,
        text: `Published. ${j.notified} ${j.notified === 1 ? "person has" : "people have"} it under the bell${j.push ? `; phone notifications sent to ${j.push.sent} device${j.push.sent === 1 ? "" : "s"}${j.push.failed ? ` (${j.push.failed} failed)` : ""}` : ""}.`,
      });
      setTitle("");
      setBody("");
      setLink("");
      setLinkChoice("");
      setPush(false);
      load();
    } catch (e: any) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="sk-card space-y-4 p-6">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink">
            <Megaphone className="h-4 w-4" /> Publish &ldquo;What&apos;s new&rdquo;
          </h3>
          <p className="text-sm text-pencil">
            Every chosen user gets it under the bell, and it is listed on the What&apos;s new page. Only what you publish here is sent; nothing goes out automatically.
          </p>
        </div>
        {loadError && <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{loadError}</p>}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-bold text-ink">
              Title ({title.trim().length}/100)
              <input className="sk-input mt-1 w-full" value={title} maxLength={100} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Scripts of any length" spellCheck />
            </label>
            <label className="block text-xs font-bold text-ink">
              Short description ({body.trim().length}/300)
              <textarea
                className="sk-input mt-1 w-full resize-none"
                rows={3}
                maxLength={300}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="e.g. The Creator Engine now writes scripts from 15 seconds to 30 minutes. Try a 5 minute YouTube script."
                spellCheck
              />
            </label>
            <label className="block text-xs font-bold text-ink">
              Opens when tapped
              <select
                className="sk-input mt-1 w-full"
                value={linkChoice}
                onChange={(e) => {
                  setLinkChoice(e.target.value);
                  setLink(e.target.value === OTHER ? "" : e.target.value);
                }}
              >
                {LINK_PAGES.map((p) => (
                  <option key={p.value || "default"} value={p.value}>
                    {p.label}
                  </option>
                ))}
                <option value={OTHER}>Another address...</option>
              </select>
            </label>
            {linkChoice === OTHER && (
              <label className="block text-xs font-bold text-ink">
                Address
                <input className="sk-input mt-1 w-full" value={link} maxLength={300} onChange={(e) => setLink(e.target.value)} placeholder="/niches or https://..." autoCapitalize="none" autoCorrect="off" spellCheck={false} />
                <span className="font-normal text-pencil">A CreatorLab page starting with / (no spaces), or an https:// address.</span>
              </label>
            )}
            <label className="block text-xs font-bold text-ink">
              Who gets it
              <select className="sk-input mt-1 w-full" value={audience} onChange={(e) => setAudience(e.target.value)}>
                <option value="all">Everyone</option>
                <option value="curators">Curators</option>
                <option value="admins">Admins</option>
                {ALLOWED_NICHES.filter((n) => n.status === "live").map((n) => (
                  <option key={n.id} value={n.id}>
                    Followers of {n.name}
                  </option>
                ))}
              </select>
            </label>
            {pushReady ? (
              <label className="flex min-h-[44px] cursor-pointer items-center gap-3 rounded-xl border-2 border-ink px-3 py-2 text-sm">
                <input type="checkbox" checked={push} onChange={(e) => setPush(e.target.checked)} className="h-5 w-5 shrink-0 accent-ink" />
                <span>
                  Also send as a phone notification <span className="text-pencil">(to people who switched phone notifications on)</span>
                </span>
              </label>
            ) : (
              <div className="rounded-xl border-2 border-ink bg-hl-yellow/40 p-3 text-sm text-ink" role="status">
                <p className="font-bold">Phone notifications cannot be sent yet</p>
                <p className="mt-1 text-pencil">
                  The server is missing {pushMissing.length ? <strong className="text-ink">{pushMissing.join(", ")}</strong> : "its push keys"}. This announcement still
                  reaches everyone under the bell and on What&apos;s new.
                </p>
                <p className="mt-1 text-pencil">
                  To switch phone notifications on: Vercel &rarr; creator-lab &rarr; Settings &rarr; Environment Variables, add the missing names for Production
                  (values from the developer&apos;s .env.local), then Deployments &rarr; Redeploy. Admin &rarr; Overview confirms.
                </p>
              </div>
            )}
          </div>

          {/* Preview: how it looks under the bell */}
          <div>
            <p className="text-xs font-bold text-ink">Preview under the bell</p>
            <div className="mt-1 rounded-xl border-2 border-ink bg-white p-3">
              <p className="flex items-start gap-2 text-sm font-bold text-ink">
                <Bell className="mt-0.5 h-4 w-4 shrink-0" />
                <span>New: {title.trim() || "Your title"}</span>
              </p>
              <p className="mt-1 pl-6 text-sm text-pencil">{body.trim() || "Your short description."}</p>
              <p className="mt-1 pl-6 text-xs text-accent">{link.trim() || "/whats-new"}</p>
              {push && pushReady && <p className="mt-2 border-t border-line pt-2 pl-6 text-xs text-pencil">On phones: &ldquo;New in CreatorLab: {title.trim() || "Your title"}&rdquo;</p>}
            </div>
            <p className="mt-2 text-xs text-pencil">To: {audienceName(audience)}</p>
          </div>
        </div>

        {confirming ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl border-2 border-ink bg-paper-deep p-3 text-sm">
            <span className="font-semibold text-ink">
              Publish to {audienceName(audience).toLowerCase()}
              {push ? " and send phone notifications" : ""}? This cannot be unsent.
            </span>
            <button type="button" onClick={publish} disabled={busy} className="sk-btn-ink flex min-h-[40px] items-center gap-1.5 px-4 text-xs">
              {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />} Yes, publish
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="sk-btn min-h-[40px] px-4 text-xs">
              Not yet
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button type="button" onClick={() => setConfirming(true)} disabled={!valid} className="sk-btn-ink min-h-[44px] px-5 text-sm disabled:opacity-40">
              Publish
            </button>
            {!valid && (
              <ul className="list-disc space-y-0.5 pl-5 text-sm text-ink" aria-live="polite">
                {problems.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            )}
          </div>
        )}
        {message && <p className={`text-sm ${message.ok ? "text-score" : "text-red-700"}`}>{message.text}</p>}
      </section>

      <section className="sk-card p-6">
        <h3 className="font-bold text-ink">Published</h3>
        {rows === null ? (
          <Loader2 className="mt-3 h-5 w-5 animate-spin text-pencil" />
        ) : rows.length === 0 ? (
          <p className="mt-2 text-sm text-pencil">Nothing published yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {rows.map((r) => {
              const pct = r.notified ? Math.round((Number(r.read_count) / r.notified) * 100) : 0;
              return (
                <li key={r.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-bold text-ink">{r.title}</p>
                    <p className="text-xs text-pencil">
                      {new Date(r.published_at).toLocaleString()} · {audienceName(r.audience)}
                    </p>
                  </div>
                  <p className="text-sm text-ink">{r.body}</p>
                  <p className="mt-1 text-xs text-pencil">
                    Reached {r.notified} · read by {r.read_count} ({pct}%)
                    {r.push_sent || r.push_failed ? ` · phone notifications ${r.push_sent} sent${r.push_failed ? `, ${r.push_failed} failed` : ""}` : ""}
                    {r.link ? ` · ${r.link}` : ""}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
