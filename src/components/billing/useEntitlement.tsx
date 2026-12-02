"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { UpgradeModal, type UpgradeInfo } from "./UpgradeModal";
import { paymentsEnabled } from "@/lib/payments/flag";

/**
 * The signed-in user's plan (from /api/billing, never cached) + the upgrade popup.
 * Re-checks whenever the page comes back into view: browser Back/Forward (bfcache "pageshow" with
 * persisted = true), or the tab becoming visible again, so a page never shows a stale paywall after paying.
 *
 * Payments paused (PAYMENTS_ENABLED off): dormant. No /api/billing request, no popup, openUpgrade does nothing.
 */
export function useEntitlement(onChange?: () => void) {
  const router = useRouter();
  const [billing, setBilling] = useState<any>(null);
  const [upgradeInfo, setUpgradeInfo] = useState<UpgradeInfo | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const enabled = paymentsEnabled();

  const reload = useCallback(async () => {
    if (!enabled) return null;
    try {
      const res = await fetch("/api/billing", { cache: "no-store" });
      const json = res.ok ? await res.json() : null;
      if (json) setBilling(json);
      return json;
    } catch {
      return null;
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    reload();
    let lastPlan: string | null = null;
    const refresh = async () => {
      const b = await reload();
      if (b && lastPlan !== null && b.plan !== lastPlan) {
        router.refresh();
        onChangeRef.current?.();
      }
      if (b) lastPlan = b.plan;
    };
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [enabled, reload, router]);

  const openUpgrade = useCallback(
    async (code: UpgradeInfo["code"], nextAt: string | null = null) => {
      if (!enabled) return;
      const b = billing || (await reload());
      setUpgradeInfo({
        code,
        nextAt,
        plans: b?.plans || [],
        currentPlan: b?.plan ?? "free",
        testMode: b?.testMode ?? true,
        freePerDay: b?.free?.limit,
      });
    },
    [billing, reload, enabled]
  );

  const upgradeModal = enabled ? <UpgradeModal info={upgradeInfo} onClose={() => setUpgradeInfo(null)} /> : null;
  return { billing, reload, openUpgrade, upgradeModal };
}
