"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export interface NicheOption {
  id: string;
  name: string;
  inCollection: boolean;
}

/**
 * Niche switcher for the Creator Engine. Step 1: pick a live niche. Step 2: decide
 *   - switch everywhere (Creators page and Creator Engine open on it on this device) or only here, and
 *   - add it to "my niches" so the user can move back and forth (only asked when it is not there yet).
 * Each niche keeps its own chats; switching hides the old niche's chats, it never deletes them.
 */
export function NicheSwitchModal({
  open,
  currentId,
  options,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  currentId: string;
  options: NicheOption[];
  onCancel: () => void;
  onConfirm: (choice: { nicheId: string; scope: "here" | "everywhere"; addToCollection: boolean }) => Promise<void> | void;
}) {
  const { t, tx } = useLanguage();
  const [target, setTarget] = useState<string | null>(null);
  const [scope, setScope] = useState<"here" | "everywhere">("everywhere");
  const [add, setAdd] = useState(true);
  const [busy, setBusy] = useState(false);
  const firstRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setTarget(null);
    setScope("everywhere");
    setAdd(true);
    setTimeout(() => firstRef.current?.focus(), 0);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  const chosen = options.find((o) => o.id === target) || null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="niche-switch-title"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border-2 border-ink bg-white p-5 sm:rounded-2xl"
      >
        <h2 id="niche-switch-title" className="text-xl font-extrabold text-ink">
          {chosen ? t("Switch to {niche}?", { niche: tx(chosen.name) }) : t("Switch niche")}
        </h2>

        {!chosen ? (
          <>
            <p className="mt-1 text-sm text-pencil">{t("Each niche keeps its own chats. Your current chats stay saved.")}</p>
            <ul className="mt-4 space-y-2">
              {options.map((o, i) => (
                <li key={o.id}>
                  <button
                    ref={i === 0 ? firstRef : undefined}
                    type="button"
                    disabled={o.id === currentId}
                    onClick={() => setTarget(o.id)}
                    className={`flex min-h-[48px] w-full items-center justify-between rounded-xl border-2 border-ink px-4 text-left text-sm font-bold ${
                      o.id === currentId ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"
                    }`}
                  >
                    <span>{tx(o.name)}</span>
                    <span className={`text-xs font-semibold ${o.id === currentId ? "text-white/80" : "text-pencil"}`}>
                      {o.id === currentId ? t("Current") : o.inCollection ? t("In my niches") : t("Not in my niches")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button type="button" onClick={onCancel} className="sk-btn mt-4 min-h-[44px] w-full">
              {t("Cancel")}
            </button>
          </>
        ) : (
          <>
            <fieldset className="mt-4">
              <legend className="text-sm font-bold text-ink">{t("Where should it switch?")}</legend>
              <div className="mt-2 space-y-2">
                {(
                  [
                    { v: "everywhere", t: "Everywhere", d: "The Creators page and the Creator Engine open on this niche." },
                    { v: "here", t: "Only here", d: "Just the Creator Engine, for now." },
                  ] as const
                ).map((o) => (
                  <label key={o.v} className={`flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-ink p-3 ${scope === o.v ? "bg-paper-deep" : "bg-white"}`}>
                    <input type="radio" name="scope" value={o.v} checked={scope === o.v} onChange={() => setScope(o.v)} className="mt-1 h-4 w-4 accent-ink" />
                    <span>
                      <span className="block text-sm font-bold text-ink">{t(o.t)}</span>
                      <span className="block text-xs text-pencil">{t(o.d)}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {!chosen.inCollection && (
              <label className="mt-4 flex min-h-[48px] cursor-pointer items-start gap-3 rounded-xl border-2 border-ink bg-white p-3">
                <input type="checkbox" checked={add} onChange={(e) => setAdd(e.target.checked)} className="mt-1 h-4 w-4 accent-ink" />
                <span>
                  <span className="block text-sm font-bold text-ink">{t("Add {niche} to my niches", { niche: tx(chosen.name) })}</span>
                  <span className="block text-xs text-pencil">{t("So you can move back and forth. Its creators then show on your Creators page.")}</span>
                </span>
              </label>
            )}

            <div className="mt-5 flex gap-2">
              <button type="button" onClick={() => setTarget(null)} className="sk-btn min-h-[44px] flex-1">
                {t("Back")}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  await onConfirm({ nicheId: chosen.id, scope, addToCollection: !chosen.inCollection && add });
                  setBusy(false);
                }}
                className="sk-btn-ink min-h-[44px] flex-1"
              >
                {busy ? "Switching…" : (
                  <span className="flex items-center justify-center gap-1.5">
                    <Check className="h-4 w-4" /> {t("Switch")}
                  </span>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
