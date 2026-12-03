"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, LifeBuoy, MessageSquarePlus, PlayCircle, Search, ThumbsDown, ThumbsUp } from "lucide-react";
import { HELP_ARTICLES, HELP_CATEGORIES, startSuggestions, type HelpArticle } from "@/lib/help/articles";
import { useMyNiches } from "@/lib/personalization/useMyNiches";
import { openFeedback } from "@/components/feedback/FeedbackDialog";
import { openTour } from "@/components/help/FirstRunTour";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useFaqs } from "@/components/faq/useFaqs";

/** "Was this helpful?" on a help topic or FAQ (signed-in users; stored as feedback kind "article"). */
function Helpful({ id }: { id: string }) {
  const { t } = useLanguage();
  const [vote, setVote] = useState<boolean | null>(null);
  const send = (helpful: boolean) => {
    setVote(helpful);
    fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "article", article: id, helpful }) }).catch(() => {});
  };
  if (vote !== null) {
    return (
      <p className="mt-3 text-sm text-pencil">
        Thanks for telling us.{" "}
        {!vote && (
          <button type="button" onClick={() => openFeedback("question")} className="font-semibold text-accent underline underline-offset-2">
            {t("Ask us what was missing")}
          </button>
        )}
      </p>
    );
  }
  return (
    <div className="mt-3 flex items-center gap-2 text-sm text-pencil">
      <span>{t("Was this helpful?")}</span>
      <button type="button" onClick={() => send(true)} className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink text-ink hover:bg-paper-deep" aria-label={t("Yes, helpful")}>
        <ThumbsUp className="h-4 w-4" />
      </button>
      <button type="button" onClick={() => send(false)} className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-ink text-ink hover:bg-paper-deep" aria-label={t("No, not helpful")}>
        <ThumbsDown className="h-4 w-4" />
      </button>
    </div>
  );
}

function Article({ a, open, onToggle }: { a: HelpArticle; open: boolean; onToggle: () => void }) {
  const { t } = useLanguage();
  return (
    <li id={a.id} className="scroll-mt-24 rounded-2xl border-2 border-ink bg-white">
      <button type="button" onClick={onToggle} aria-expanded={open} aria-controls={`${a.id}-body`} className="flex min-h-[56px] w-full items-center justify-between gap-3 px-4 py-3 text-left">
        <span>
          <span className="block text-base font-extrabold text-ink">{t(a.title)}</span>
          <span className="block text-sm text-pencil">{t(a.summary)}</span>
        </span>
        <ChevronDown className={`h-5 w-5 shrink-0 text-ink transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div id={`${a.id}-body`} className="border-t border-line px-4 pb-4 pt-3">
          {a.steps && (
            <ol className="list-decimal space-y-1.5 pl-5 text-[15px] text-ink">
              {a.steps.map((s) => (
                <li key={s}>{t(s)}</li>
              ))}
            </ol>
          )}
          {a.points && (
            <ul className="list-disc space-y-1.5 pl-5 text-[15px] text-ink">
              {a.points.map((s) => (
                <li key={s}>{t(s)}</li>
              ))}
            </ul>
          )}
          {a.link && (
            <Link href={a.link.href} className="sk-btn mt-3 inline-flex min-h-[44px] items-center px-4 text-sm">
              {t(a.link.label)}
            </Link>
          )}
          <Helpful id={a.id} />
        </div>
      )}
    </li>
  );
}

type MyFeedback = { id: string; kind: string; message: string | null; status: string; admin_reply: string | null; created_at: string };

/**
 * Help Center (Phase 5): what CreatorLab is, how to start, niches, chats and limits, FAQs, personalized "where to
 * start" from the user's niche and goals, the tour, feedback, and the user's own feedback with replies.
 * No payment, locked content or unlocking is mentioned (everything is open).
 */
export function HelpCenter() {
  const { t, tx, lang } = useLanguage();
  const myNiches = useMyNiches();
  const { faqs: helpFaqs } = useFaqs("help");
  const [signedIn, setSignedIn] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [goals, setGoals] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [mine, setMine] = useState<MyFeedback[]>([]);

  useEffect(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((me) => {
        if (!me?.signedIn) return;
        setSignedIn(true);
        setName((me.displayName || "").split(" ")[0] || null);
        fetch("/api/personalization", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((p) => setGoals(Array.isArray(p?.personalization?.goals) ? p.personalization.goals : []))
          .catch(() => {});
        fetch("/api/feedback", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((f) => setMine(f?.feedback || []))
          .catch(() => {});
      })
      .catch(() => {});
    // Open a topic linked with #id
    const hash = window.location.hash.slice(1);
    if (hash && HELP_ARTICLES.some((a) => a.id === hash)) setOpenId(hash);
  }, []);

  const nicheName = myNiches.niches[0]?.name || null;
  const suggestions = useMemo(() => startSuggestions(goals, nicheName ? tx(nicheName) : null, t), [goals, nicheName, t, tx]);
  const q = query.trim().toLowerCase();
  const matches = (text: string) => !q || q.split(/\s+/).every((w) => text.toLowerCase().includes(w));
  const articles = HELP_ARTICLES.filter((a) => matches([a.title, a.summary, ...(a.steps || []), ...(a.points || [])].map((x) => `${x} ${t(x)}`).join(" ")));
  const faqs = helpFaqs.filter((f) => matches(`${f.question} ${f.answer}`));

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:py-16">
      <span className="sk-pill">
        <LifeBuoy className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" /> {t("Help Center")}
      </span>
      <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
        {name ? t("{name}, how can we", { name }) + " " : t("How can we") + " "}
        <span className="whitespace-nowrap">
          <span className="hl-yellow">{t("help")}</span>{lang === "fr" ? " ?" : "?"}
        </span>
      </h1>

      <label className="relative mt-6 block">
        <span className="sr-only">{t("Search help")}</span>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-pencil" aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Search: chats, length, niche, privacy...")}
          className="sk-input min-h-[52px] w-full pl-12 text-base"
          enterKeyHint="search"
        />
      </label>

      <div className="mt-6 flex flex-wrap gap-2">
        <button type="button" onClick={openTour} className="sk-btn-ink flex min-h-[44px] items-center gap-2 px-4 text-sm">
          <PlayCircle className="h-4 w-4" /> {t("Take the tour")}
        </button>
        <button type="button" onClick={() => openFeedback()} className="sk-btn flex min-h-[44px] items-center gap-2 px-4 text-sm">
          <MessageSquarePlus className="h-4 w-4" /> {t("Send feedback")}
        </button>
        <Link href="/script-generator" className="sk-btn flex min-h-[44px] items-center px-4 text-sm">
          {t("Open the Creator Engine")}
        </Link>
      </div>

      {!q && signedIn && (
        <section className="mt-10" aria-labelledby="start-title">
          <h2 id="start-title" className="text-2xl font-extrabold text-ink">
            Where to start{nicheName ? ` in ${nicheName}` : ""}
          </h2>
          <p className="mt-1 text-sm text-pencil">{t("Based on your niche and goals. Change your goals in your profile.")}</p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {suggestions.map((s) => (
              <li key={s.title}>
                <Link href={s.href} className="block h-full rounded-2xl border-2 border-ink bg-white p-4 hover:bg-paper-deep">
                  <span className="block font-extrabold text-ink">{s.title}</span>
                  <span className="mt-1 block text-sm text-ink">{s.body}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(Object.keys(HELP_CATEGORIES) as HelpArticle["category"][]).map((cat) => {
        const list = articles.filter((a) => a.category === cat);
        if (!list.length) return null;
        return (
          <section key={cat} className="mt-10" aria-labelledby={`cat-${cat}`}>
            <h2 id={`cat-${cat}`} className="text-2xl font-extrabold text-ink">
              {t(HELP_CATEGORIES[cat])}
            </h2>
            <ul className="mt-4 space-y-3">
              {list.map((a) => (
                <Article key={a.id} a={a} open={openId === a.id || Boolean(q)} onToggle={() => setOpenId(openId === a.id ? null : a.id)} />
              ))}
            </ul>
          </section>
        );
      })}

      {faqs.length > 0 && (
        <section className="mt-10" aria-labelledby="faq-title">
          <h2 id="faq-title" className="text-2xl font-extrabold text-ink">
            {t("Questions people ask")}
          </h2>
          <ul className="mt-4 divide-y divide-line rounded-2xl border-2 border-ink bg-white">
            {faqs.map((f) => (
              <li key={f.slug} className="p-4">
                <details open={Boolean(q)}>
                  <summary className="cursor-pointer list-none text-base font-bold text-ink">{f.question}</summary>
                  <p className="mt-2 whitespace-pre-line text-[15px] text-ink">{f.answer}</p>
                  {signedIn && <Helpful id={`faq-${f.slug}`} />}
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {q && !articles.length && !faqs.length && (
        <div className="mt-10 rounded-2xl border-2 border-ink bg-white p-5">
          <p className="font-bold text-ink">{t("No help topic matches")} &ldquo;{query}&rdquo;.</p>
          <button type="button" onClick={() => openFeedback("question")} className="sk-btn-ink mt-3 min-h-[44px] px-4 text-sm">
            {t("Ask us instead")}
          </button>
        </div>
      )}

      {signedIn && (
        <section id="my-feedback" className="mt-12 scroll-mt-24" aria-labelledby="mine-title">
          <h2 id="mine-title" className="text-2xl font-extrabold text-ink">
            {t("Your feedback")}
          </h2>
          {mine.length === 0 ? (
            <p className="mt-2 text-sm text-pencil">
              Nothing sent yet.{" "}
              <button type="button" onClick={() => openFeedback()} className="font-semibold text-accent underline underline-offset-2">
                {t("Send feedback")}
              </button>
            </p>
          ) : (
            <ul className="mt-4 space-y-3">
              {mine.map((f) => (
                <li key={f.id} className="rounded-2xl border-2 border-ink bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-pencil">
                    <span className="font-bold uppercase tracking-wide">{t(f.kind)}</span>
                    <span>
                      {new Date(f.created_at).toLocaleDateString(lang === "fr" ? "fr-FR" : undefined)} · {t(f.status === "new" ? "received" : f.status.replace("_", " "))}
                    </span>
                  </div>
                  {f.message && <p className="mt-1 whitespace-pre-wrap text-[15px] text-ink">{f.message}</p>}
                  {f.admin_reply && (
                    <div className="mt-3 rounded-xl bg-paper-deep p-3">
                      <p className="text-xs font-bold text-ink">{t("CreatorLab team")}</p>
                      <p className="mt-1 whitespace-pre-wrap text-sm text-ink">{f.admin_reply}</p>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
