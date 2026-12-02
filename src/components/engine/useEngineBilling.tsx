"use client";

import { useEffect, useState } from "react";
import type { ReadonlyURLSearchParams } from "next/navigation";
import { ArrowRight, CheckCircle2, Clock } from "lucide-react";
import { UpgradeModal, type UpgradeInfo } from "@/components/billing/UpgradeModal";
import { LiveCountdown } from "@/components/billing/LiveCountdown";
import { paymentsEnabled } from "@/lib/payments/flag";

/**
 * Plan line, out-of-scripts banner, "you upgraded" note and upgrade popup for the Creator Engine.
 * Payments paused (PAYMENTS_README.md): dormant. No /api/billing request, nothing renders, openUpgrade does nothing.
 * The server enforces every limit; this only drives the UI.
 */
export function useEngineBilling(searchParams: ReadonlyURLSearchParams) {
  const payOn = paymentsEnabled();
  const [billing, setBilling] = useState<any>(null);
  const [upgradeInfo, setUpgradeInfo] = useState<UpgradeInfo | null>(null);
  const [justUpgraded, setJustUpgraded] = useState(false);

  const loadBilling = async () => {
    if (!payOn) return null;
    try {
      const res = await fetch("/api/billing", { cache: "no-store" });
      const json = res.ok ? await res.json() : null;
      if (json) setBilling(json);
      return json;
    } catch {
      return null;
    }
  };

  useEffect(() => {
    if (!payOn) return;
    loadBilling();
    // Back/Forward cache or returning to the tab: never show a stale paywall after paying
    const onShow = (e: PageTransitionEvent) => e.persisted && loadBilling();
    const onVisible = () => document.visibilityState === "visible" && loadBilling();
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // One-time "you upgraded" confirmation (?upgraded=1 from the payment return page), removed from the URL
  useEffect(() => {
    if (searchParams.get("upgraded") === "1") {
      setJustUpgraded(true);
      const url = new URL(window.location.href);
      url.searchParams.delete("upgraded");
      window.history.replaceState(null, "", url.pathname + url.search + url.hash);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openUpgrade = async (code: UpgradeInfo["code"], nextAt: string | null) => {
    if (!payOn) return;
    const b = billing || (await loadBilling());
    setUpgradeInfo({ code, nextAt, plans: b?.plans || [], currentPlan: b?.plan ?? "free", testMode: b?.testMode ?? true, freePerDay: b?.free?.limit });
  };
  const blockedNow = billing?.blocked && (!billing.blocked.nextAt || new Date(billing.blocked.nextAt).getTime() > Date.now()) ? billing.blocked : null;

  const ui = !payOn ? null : (
    <>
      {justUpgraded && billing && (billing.plan === "creator" || billing.plan === "agency") && (
        <div role="status" className="mx-auto mb-3 flex max-w-4xl items-start gap-3 rounded-2xl border-2 border-ink bg-hl-mint p-4">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-ink" />
          <div className="min-w-0 flex-1">
            <p className="text-base font-extrabold text-ink sm:text-lg">You&apos;re now on {billing.plan === "agency" ? "Agency & Academy" : "Creator"}!</p>
            <p className="text-sm text-ink/80">All creators unlocked, {billing.dailyLimit > 0 ? `${billing.dailyLimit} scripts per day` : "unlimited scripts"}.</p>
          </div>
          <button type="button" onClick={() => setJustUpgraded(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-ink hover:bg-white/60" aria-label="Dismiss">
            <span aria-hidden className="text-xl leading-none">×</span>
          </button>
        </div>
      )}
      {billing && blockedNow && billing.plan === "free" && (
        <div className="mx-auto mb-3 max-w-4xl rounded-2xl border-2 border-ink bg-hl-yellow p-4 sm:flex sm:items-center sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-lg font-extrabold leading-tight text-ink">You&apos;re out of scripts for today</p>
            <p className="mt-1 text-sm text-ink/80">You&apos;ve used your free script. Come back in 24 hours, or subscribe to keep creating.</p>
            {blockedNow.nextAt && (
              <p className="mt-2 flex items-center gap-1.5 text-sm font-bold text-ink">
                <Clock className="h-4 w-4 shrink-0" /> Next free script in <LiveCountdown to={blockedNow.nextAt} onDone={loadBilling} />
              </p>
            )}
          </div>
          <button type="button" onClick={() => openUpgrade(blockedNow.code, blockedNow.nextAt)} className="mt-3 flex min-h-[52px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-ink px-7 text-lg font-extrabold text-white sm:mt-0 sm:w-auto">
            Subscribe <ArrowRight className="h-5 w-5" />
          </button>
        </div>
      )}
      {billing && billing.plan !== "staff" && !(blockedNow && billing.plan === "free") && (
        <div className="mx-auto mb-2 flex max-w-4xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-1 text-xs sm:text-sm">
          {billing.plan === "creator" || billing.plan === "agency" ? (
            <span className="text-pencil">
              {billing.dailyLimit > 0 ? `${Math.max(0, billing.dailyLimit - billing.usedToday)} of ${billing.dailyLimit} scripts left today` : "Unlimited scripts"}
            </span>
          ) : (
            <span className="text-pencil">
              <span className="font-bold text-ink">{billing.free?.remaining ?? 0}</span> free script{billing.free?.remaining === 1 ? "" : "s"} left today
            </span>
          )}
          {billing.plan !== "agency" && (
            <button type="button" onClick={() => openUpgrade("UPGRADE", null)} className="rounded-lg border-2 border-ink px-3 py-1 font-bold text-ink hover:bg-ink hover:text-white">
              {billing.plan === "creator" ? "Upgrade" : "Subscribe"}
            </button>
          )}
        </div>
      )}
      <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo(null)} />
    </>
  );

  return { payOn, billing, blockedNow, loadBilling, openUpgrade, ui };
}
