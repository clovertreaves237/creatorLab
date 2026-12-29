"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, BookOpen, Check, Copy, ExternalLink, Film, Mail, PenLine, Radio, Search, ShieldCheck } from "lucide-react";
import { ALLOWED_NICHES, getNicheById } from "@/lib/constants/niches";
import { DEFAULT_PERIOD, isSearchPeriod, SEARCH_PERIODS, type SearchPeriod, type SearchResultItem, type SourceGroup, type SourceType } from "@/lib/types/search";
import { track } from "@/lib/activity/track";
import { useMyNiches } from "@/lib/personalization/useMyNiches";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Badge, Button, Card, Chips, EmptyState, Segmented, Skeleton, useToast } from "@/components/ds";
import { cn } from "@/lib/utils";

const SOURCE_TYPES = ["news", "blogs", "documentaries", "newsletters"] as const;
const TYPE_LABEL: Record<SourceType | "all", string> = { all: "All sources", news: "News", blogs: "Blogs", documentaries: "Videos", newsletters: "Newsletters" };
const TYPE_ICON: Record<SourceType, React.ReactNode> = {
  news: <Radio className="h-3.5 w-3.5" />,
  blogs: <BookOpen className="h-3.5 w-3.5" />,
  documentaries: <Film className="h-3.5 w-3.5" />,
  newsletters: <Mail className="h-3.5 w-3.5" />,
};
const PERIOD_LABEL: Record<SearchPeriod, string> = { 1: "24 hours", 3: "3 days", 7: "7 days", 14: "14 days", 30: "30 days" };

/**
 * Topics (Section 3.4, FR-21 to FR-27), redesign 2026-12-29.
 * Real results only: recent YouTube videos (YouTube Data API) and, when the Gemini plan allows Google Search, real web
 * articles (only links Google actually returned; a result without a real publish date is left out). The period is a
 * filter (24 hours to 30 days, 7 by default), kept in the address with the niche, source type and words.
 * FR-22 up to 10 results, most recent first. FR-23 grouped by source. FR-24 source, date, title, snippet, link in a
 * new tab. FR-25 source-type filters. FR-26 searches are never stored. FR-27 snippets only.
 */
function SearchContent() {
  const { t, tx, lang } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState(searchParams.get("topic") || searchParams.get("q") || "");
  const [selectedNiche, setSelectedNiche] = useState(searchParams.get("niche") || "branding-marketing");
  const [selectedType, setSelectedType] = useState<"all" | SourceType>(((SOURCE_TYPES as readonly string[]).includes(searchParams.get("type") || "") ? searchParams.get("type") : "all") as "all" | SourceType);
  const [days, setDays] = useState<SearchPeriod>(isSearchPeriod(searchParams.get("days")) ? (Number(searchParams.get("days")) as SearchPeriod) : DEFAULT_PERIOD);
  const [viewMode, setViewMode] = useState<"grouped" | "flat">("flat");

  const [results, setResults] = useState<SearchResultItem[]>([]);
  const [groups, setGroups] = useState<SourceGroup[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState<string | null>(null);

  const activeNiche = getNicheById(selectedNiche) || ALLOWED_NICHES[0];

  // Personalisation: only the user's own niches
  const myNiches = useMyNiches();
  useEffect(() => {
    if (myNiches.loading || myNiches.niches.length === 0) return;
    if (!myNiches.has(selectedNiche)) setSelectedNiche(myNiches.niches[0].id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myNiches.loading, myNiches.ids.join(",")]);

  const fetchResults = useCallback(
    async (searchQuery: string, niche: string, type: "all" | SourceType, period: SearchPeriod) => {
      setLoading(true);
      setFailed(null);
      const params = new URLSearchParams();
      if (searchQuery) params.set("topic", searchQuery);
      if (niche) params.set("niche", niche);
      if (type !== "all") params.set("type", type);
      if (period !== DEFAULT_PERIOD) params.set("days", String(period));
      // The address keeps the search, so it can be shared or reopened
      router.replace(`${pathname}?${params.toString()}`, { scroll: false });
      try {
        const res = await fetch(`/api/search?${params.toString()}`, { cache: "no-store" });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Search failed. Please try again.");
        setResults(data.results || []);
        setGroups(data.groups || []);
        setNotes(Array.isArray(data.notes) ? data.notes : []);
      } catch (err: any) {
        setResults([]);
        setGroups([]);
        setFailed(err?.message || "Search failed. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [router, pathname]
  );

  useEffect(() => {
    fetchResults(query, selectedNiche, selectedType, days);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- typing does not search; the query runs on submit or when a filter changes
  }, [fetchResults, selectedNiche, selectedType, days]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // FR-26: record that a search happened, never the search text
    track("topic_search", { nicheId: selectedNiche, metadata: { source_type: selectedType, days } });
    fetchResults(query, selectedNiche, selectedType, days);
  };

  const periodText = days === 1 ? t("the last 24 hours") : t("the last {n} days", { n: days });
  const longer = SEARCH_PERIODS.find((p) => p > days);
  const niches = myNiches.niches.length ? myNiches.niches : ALLOWED_NICHES.filter((n) => n.id === selectedNiche);
  const dateFmt = (iso: string) => new Date(iso).toLocaleDateString(lang === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-4 pb-16 pt-6 text-left sm:pt-10">
      {/* FR-21: reachable from the feed and the niche page; the niche the topics are about */}
      <div className="mb-5">
        <h1 className="text-h2 sm:text-h1">{t("Topics")}</h1>
        <p className="mt-1 text-small text-pencil">
          {t("What people are publishing about {niche} right now: recent videos and articles, with their real dates.", { niche: tx(activeNiche.name) })}
        </p>
      </div>

      {/* Search box (FR-21) */}
      <form onSubmit={submit} className="relative mb-4">
        <label htmlFor="topic-query" className="sr-only">
          {t("Search a topic")}
        </label>
        <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-pencil" aria-hidden />
        <input
          id="topic-query"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("Any topic (optional)")}
          className="h-[52px] w-full rounded-card border-2 border-ink/80 bg-white pl-12 pr-28 text-body text-ink placeholder:text-pencil-light focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent/40"
        />
        <Button type="submit" variant="primary" size="sm" loading={loading} className="absolute right-2 top-1/2 -translate-y-1/2">
          {t("Search")}
        </Button>
      </form>

      {/* Filters: niche, period, source type (FR-25) */}
      <div className="mb-5 space-y-2.5">
        {niches.length > 1 && (
          <Chips label={t("Niche")} value={selectedNiche} onChange={setSelectedNiche} options={niches.map((n) => ({ value: n.id, label: tx(n.name) }))} />
        )}
        <Chips
          label={t("Period")}
          value={String(days)}
          onChange={(v) => setDays(Number(v) as SearchPeriod)}
          options={SEARCH_PERIODS.map((p) => ({ value: String(p), label: t(PERIOD_LABEL[p]) }))}
        />
        <Chips
          label={t("Source type")}
          value={selectedType}
          onChange={(v) => setSelectedType(v as "all" | SourceType)}
          options={(["all", "news", "blogs", "documentaries", "newsletters"] as const).map((type) => ({ value: type, label: t(TYPE_LABEL[type]) }))}
        />
      </div>

      {/* Result line: how many, from when, and the view */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-small text-pencil">
          {loading ? t("Searching {period}...", { period: periodText }) : t("{n} results from {period}, newest first", { n: results.length, period: periodText })}
        </p>
        <Segmented
          label={t("View")}
          value={viewMode}
          onChange={setViewMode}
          options={[
            { value: "flat", label: t("Newest first") },
            { value: "grouped", label: t("By source") },
          ]}
        />
      </div>

      {notes.length > 0 && (
        <div className="mb-4 rounded-card bg-paper-deep px-4 py-3 text-small text-pencil">
          {notes.map((n) => (
            <p key={n}>{t(n)}</p>
          ))}
        </div>
      )}

      {/* Results */}
      {loading ? (
        <div className="space-y-3" aria-hidden>
          {[0, 1, 2].map((i) => (
            <Card key={i} className="space-y-2.5 p-4">
              <Skeleton className="h-4 w-1/3" />
              <Skeleton className="h-5 w-5/6" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-10 w-full" />
            </Card>
          ))}
        </div>
      ) : failed ? (
        <Card>
          <EmptyState
            title={t("The search did not work this time")}
            body={t(failed)}
            action={
              <Button variant="primary" onClick={() => fetchResults(query, selectedNiche, selectedType, days)}>
                {t("Try again")}
              </Button>
            }
          />
        </Card>
      ) : results.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Search className="h-6 w-6" />}
            title={t("Nothing from {period}", { period: periodText })}
            body={t("No real result was published in this period for this search. Try a longer period or other words.")}
            action={
              longer ? (
                <Button variant="primary" onClick={() => setDays(longer)}>
                  {t("Search the last {n} days", { n: longer })}
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : viewMode === "grouped" ? (
        /* FR-23: grouped by source, each group with its name and how many results it returned */
        <div className="space-y-5">
          {groups.map((group) => (
            <Card key={group.sourceName} as="section" className="p-4">
              <div className="mb-1 flex items-center gap-2 border-b border-line pb-3">
                <Badge tone="neutral">{TYPE_ICON[group.sourceType]}</Badge>
                <h2 className="min-w-0 flex-1 truncate text-title text-ink">{group.sourceName}</h2>
                <span className="shrink-0 text-small tabular-nums text-pencil">{t("{n} results", { n: group.count })}</span>
              </div>
              <ul className="divide-y divide-line">
                {group.items.map((item) => (
                  <li key={item.id}>
                    <ResultCard item={item} nicheId={selectedNiche} dateFmt={dateFmt} inGroup />
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <ul className="space-y-3">
          {results.map((item) => (
            <li key={item.id}>
              <Card className="p-4">
                <ResultCard item={item} nicheId={selectedNiche} dateFmt={dateFmt} />
              </Card>
            </li>
          ))}
        </ul>
      )}

      {/* FR-26 / FR-27, said plainly */}
      <p className="mt-8 flex items-center gap-2 text-caption text-pencil">
        <ShieldCheck className="h-4 w-4 shrink-0 text-score" />
        {t("Your searches are not saved. Results show a short snippet and link to the original.")}
      </p>
    </div>
  );
}

/** One result (FR-24): source, real date, title linking to the original in a new tab, short snippet (FR-27), actions. */
function ResultCard({ item, nicheId, dateFmt, inGroup = false }: { item: SearchResultItem; nicheId: string; dateFmt: (iso: string) => string; inGroup?: boolean }) {
  const { t } = useLanguage();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(item.snippet);
    } catch {}
    setCopied(true);
    toast(t("Snippet copied"));
    setTimeout(() => setCopied(false), 2000);
  };
  const rel = item.relativeTime === "Today" ? t("Today") : item.relativeTime === "Yesterday" ? t("Yesterday") : t("{n} days ago", { n: parseInt(item.relativeTime, 10) || 0 });

  return (
    <article className={cn("space-y-2", inGroup && "py-4")}>
      <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-caption text-pencil">
        {!inGroup && <span className="max-w-full truncate font-bold text-ink">{item.sourceName}</span>}
        <Badge tone="neutral" className="h-5 px-2">
          {TYPE_ICON[item.sourceType]} {t(TYPE_LABEL[item.sourceType])}
        </Badge>
        <span className="tabular-nums" title={item.publishDate}>
          {rel} · {dateFmt(item.publishDate)}
        </span>
      </p>
      <h3 className="text-title leading-snug text-ink [overflow-wrap:anywhere]">
        <a href={item.url} target="_blank" rel="noopener noreferrer" className="hover:underline">
          {item.title}
          <ExternalLink className="ml-1 inline h-3.5 w-3.5 align-baseline text-pencil" aria-label={t("opens in a new tab")} />
        </a>
      </h3>
      {item.snippet && <p className="line-clamp-2 text-small text-pencil [overflow-wrap:anywhere]">{item.snippet}</p>}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <Link
          href={`/script-generator?topic=${encodeURIComponent(item.title)}&context=${encodeURIComponent(item.snippet)}&niche=${nicheId}`}
          className="inline-flex h-10 items-center gap-1.5 rounded-control border-2 border-ink bg-ink px-3.5 text-small font-bold text-white hover:bg-ink-soft"
        >
          <PenLine className="h-4 w-4" /> {t("Use in Creator Engine")} <ArrowRight className="h-3.5 w-3.5" />
        </Link>
        <Button size="sm" variant="ghost" onClick={copy}>
          {copied ? <Check className="h-4 w-4 text-score" /> : <Copy className="h-4 w-4" />} {t("Copy snippet")}
        </Button>
      </div>
    </article>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="mx-auto w-full max-w-3xl flex-1 px-4 py-16" />}>
      <SearchContent />
    </Suspense>
  );
}
