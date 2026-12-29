"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Check, ChevronDown, Loader2, Plus } from "lucide-react";
import { ALLOWED_NICHES, getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { readActiveNiche, writeActiveNiche } from "@/lib/chat/client";
import { landingNiche, nicheFeedPath } from "@/lib/niches/landing";
import { track } from "@/lib/activity/track";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { HeaderSheet, useHeaderPanel } from "@/components/layout/HeaderSheet";
import { useToast } from "@/components/ds";
import { cn } from "@/lib/utils";

// The header renders the switcher twice (desktop and phone): one request serves both, reused for 5 seconds
let shared: { at: number; promise: Promise<string[]> } | null = null;
function loadMyNiches(): Promise<string[]> {
  if (shared && Date.now() - shared.at < 5000) return shared.promise;
  const promise = fetch("/api/my-niches", { cache: "no-store" })
    .then((r) => (r.ok ? r.json() : { niches: [] }))
    .then((j) => (Array.isArray(j.niches) ? (j.niches as string[]) : []))
    .catch(() => []);
  shared = { at: Date.now(), promise };
  return promise;
}

/**
 * Header niche switcher (redesign Phase 1, FR-11): a compact pill with the current niche. It opens a floating card
 * from the top (like the bell and the colour palette; closes with X, tap outside, Escape, swipe and page change).
 * Choosing a niche goes straight to its feed with a short "Now viewing ..." toast; no picker page in between.
 * Other live niches can be added to the collection from here ("add this niche to my collection").
 */
export function NicheSwitcher({ className }: { className?: string }) {
  const { t, tx } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const { id: panelId, open, setOpen, toggle } = useHeaderPanel();
  const button = useRef<HTMLButtonElement>(null);
  const [saved, setSaved] = useState<string[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(() => {
    loadMyNiches().then(setSaved);
  }, []);
  useEffect(() => {
    load();
  }, [load, pathname]);

  // The niche on screen: the feed's address, otherwise the remembered one
  const fromPath = pathname.startsWith("/niches/") ? decodeURIComponent(pathname.split("/")[2] || "") : "";
  const currentId = (fromPath && getNicheById(fromPath) ? fromPath : null) || landingNiche(saved || [], typeof window !== "undefined" ? readActiveNiche() : null);
  const current = currentId ? getNicheById(currentId) : null;

  const go = (id: string) => {
    const n = getNicheById(id);
    setOpen(false);
    writeActiveNiche(id);
    track("niche_switched", { nicheId: id });
    if (n) toast(t("Now viewing {niche}", { niche: tx(n.name) }), "info");
    router.push(nicheFeedPath(id));
  };

  const addAndGo = async (id: string) => {
    setBusy(id);
    try {
      const res = await fetch("/api/my-niches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche_id: id }) });
      if (!res.ok) throw new Error();
      setSaved((s) => Array.from(new Set([...(s || []), id])));
      shared = null;
      track("niche_saved", { nicheId: id });
      go(id);
    } catch {
      toast(t("Could not add this niche. Please try again."), "error");
    } finally {
      setBusy(null);
    }
  };

  // While the list loads, keep the pill's space so the page does not jump when it appears
  if (saved === null) return <span aria-hidden className={cn("inline-block h-9 w-36 rounded-full bg-paper-deep", className)} />;
  if (saved.length === 0) return null;
  const mine = ALLOWED_NICHES.filter((n) => saved.includes(n.id));
  const others = ALLOWED_NICHES.filter((n) => isLiveNiche(n.id) && !saved.includes(n.id));

  return (
    <>
      <button
        ref={button}
        type="button"
        data-header-panel-trigger
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={current ? t("Niche: {niche}. Change niche", { niche: tx(current.name) }) : t("Change niche")}
        className={cn(
          "inline-flex h-9 min-w-0 max-w-[220px] items-center gap-1.5 rounded-full border-2 border-ink bg-white pl-3.5 pr-2.5 text-small font-bold text-ink transition-colors hover:bg-paper-deep",
          className
        )}
      >
        <span className="truncate">{current ? tx(current.name) : t("Choose a niche")}</span>
        <ChevronDown className={cn("h-4 w-4 shrink-0 transition-transform duration-1", open && "rotate-180")} />
      </button>

      <HeaderSheet
        id={panelId}
        open={open}
        onClose={() => setOpen(false)}
        anchorRef={button}
        title={t("Your niches")}
        closeLabel={t("Close niche list")}
        footer={
          <Link href="/niches?change=1" onClick={() => setOpen(false)} className="flex min-h-[44px] items-center justify-center text-small font-bold text-ink underline underline-offset-4">
            {t("Manage niches")}
          </Link>
        }
      >
        <ul className="p-2" role="list">
          {mine.map((n) => {
            const on = n.id === currentId;
            return (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => (on ? setOpen(false) : go(n.id))}
                  aria-current={on ? "page" : undefined}
                  className={cn("flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 text-left text-body font-semibold", on ? "bg-ink text-white" : "text-ink hover:bg-paper-deep")}
                >
                  <span className="min-w-0 flex-1 truncate">{tx(n.name)}</span>
                  {on && <Check className="h-4 w-4 shrink-0" strokeWidth={3} />}
                </button>
              </li>
            );
          })}
        </ul>
        {others.length > 0 && (
          <div className="border-t border-line p-2">
            <p className="px-3 pb-1 pt-2 text-caption font-bold text-pencil">{t("Add to my niches")}</p>
            <ul role="list">
              {others.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => addAndGo(n.id)}
                    disabled={Boolean(busy)}
                    className="flex min-h-[48px] w-full items-center gap-3 rounded-control px-3 text-left text-body text-ink hover:bg-paper-deep disabled:opacity-50"
                  >
                    <span className="min-w-0 flex-1 truncate">{tx(n.name)}</span>
                    {busy === n.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 shrink-0" />}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </HeaderSheet>
    </>
  );
}
