"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { ALLOWED_NICHES, isLiveNiche } from "@/lib/constants/niches";
import { createClient } from "@/lib/supabase/client";
import { writeActiveNiche } from "@/lib/chat/client";
import { nicheFeedPath } from "@/lib/niches/landing";
import { track } from "@/lib/activity/track";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { Badge, Card, IconButton, useToast } from "@/components/ds";
import { cn } from "@/lib/utils";

/**
 * The niche picker (redesign Phase 1): one clean screen, a short description per niche.
 * mode "first":  the user has no saved niche yet. Tapping a niche saves it and opens its feed.
 * mode "change": "Change niche". Tap a saved niche to open it, tap another to add it to your niches and open it,
 *                or remove one (at least one live niche always stays).
 * FR-8 (pick before viewing), FR-9 (save niches), FR-12 (remove a saved niche).
 */
export function NichePicker({ saved: initialSaved, mode }: { saved: string[]; mode: "first" | "change" }) {
  const { t, tx } = useLanguage();
  const router = useRouter();
  const toast = useToast();
  const supabase = createClient();
  const [saved, setSaved] = useState<string[]>(initialSaved);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const live = ALLOWED_NICHES.filter((n) => n.status === "live");
  const soon = ALLOWED_NICHES.filter((n) => n.status !== "live");

  const open = (id: string, name: string) => {
    writeActiveNiche(id);
    toast(t("Now viewing {niche}", { niche: tx(name) }), "info");
    router.push(nicheFeedPath(id));
  };

  // FR-9 / FR-12: add a niche to the user's saved niches, or remove it
  const toggleSaveNiche = async (id: string, add: boolean) => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw new Error("Please sign in again.");
    if (add) {
      const { error: err } = await supabase.from("user_niches").insert({ user_id: user.id, niche_id: id });
      if (err && !/duplicate|unique/i.test(err.message)) throw new Error("Could not add this niche. Please try again.");
      setSaved((s) => Array.from(new Set([...s, id])));
      track("niche_saved", { nicheId: id });
    } else {
      const { error: err } = await supabase.from("user_niches").delete().eq("user_id", user.id).eq("niche_id", id);
      if (err) throw new Error("Could not remove this niche. Please try again.");
      setSaved((s) => s.filter((x) => x !== id));
      track("niche_removed", { nicheId: id });
    }
  };

  const choose = async (id: string, name: string) => {
    if (!isLiveNiche(id) || busy) return;
    setError(null);
    if (saved.includes(id)) return open(id, name);
    setBusy(id);
    try {
      await toggleSaveNiche(id, true);
      open(id, name);
    } catch (e: any) {
      setError(e?.message || "Could not add this niche. Please try again.");
      setBusy(null);
    }
  };

  const remove = async (id: string) => {
    if (saved.filter((s) => isLiveNiche(s)).length <= 1) {
      setError("Keep at least one niche so we know what to show you. Add another niche first, then remove this one.");
      return;
    }
    setError(null);
    setBusy(id);
    try {
      await toggleSaveNiche(id, false);
    } catch (e: any) {
      setError(e?.message || "Could not remove this niche. Please try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-16">
      <h1 className="text-h2 sm:text-h1">
        {mode === "first" ? (
          <>
            {t("Pick your")} <span className="hl-yellow">{t("niche")}</span>
          </>
        ) : (
          t("Your niches")
        )}
      </h1>
      <p className="mt-2 max-w-xl text-body text-pencil">
        {mode === "first"
          ? t("CreatorLab only shows you the creators, videos and topics of your niche. You can add more or change it any time.")
          : t("Open a niche, add another one, or remove one you no longer follow.")}
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-control bg-hl-yellow px-4 py-3 text-small font-semibold text-ink">
          {t(error)}
        </p>
      )}

      <ul className="mt-8 space-y-3">
        {live.map((n) => {
          const isSaved = saved.includes(n.id);
          return (
            <li key={n.id}>
              <Card interactive className={cn("flex items-stretch", isSaved && mode === "change" && "border-ink")}>
                <button
                  type="button"
                  onClick={() => choose(n.id, n.name)}
                  disabled={Boolean(busy)}
                  className="flex min-h-[88px] min-w-0 flex-1 items-center gap-4 rounded-card p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:p-5"
                >
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="text-title text-ink">{tx(n.name)}</span>
                      {isSaved && (
                        <Badge tone="yellow">
                          <Check className="h-3 w-3" strokeWidth={3} /> {t("In my niches")}
                        </Badge>
                      )}
                    </span>
                    <span className="mt-1 block text-small text-pencil">{tx(n.description)}</span>
                  </span>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink text-white">
                    {busy === n.id ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
                  </span>
                </button>
                {mode === "change" && isSaved && (
                  <div className="flex items-center border-l border-line pr-2 pl-1">
                    <IconButton label={t("Remove {niche} from my niches", { niche: tx(n.name) })} onClick={() => remove(n.id)} disabled={Boolean(busy)}>
                      <X className="h-5 w-5" />
                    </IconButton>
                  </div>
                )}
              </Card>
            </li>
          );
        })}
      </ul>

      {soon.length > 0 && (
        <p className="mt-8 text-small text-pencil">
          <span className="font-bold text-ink">{t("Coming soon")}:</span> {soon.map((n) => tx(n.name)).join(", ")}
        </p>
      )}
    </div>
  );
}
