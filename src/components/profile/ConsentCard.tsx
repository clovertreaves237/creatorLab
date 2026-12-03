"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, ShieldCheck } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * "Help improve CreatorLab" opt-in (Phase 4). Off unless the user turns it on.
 * Explains exactly what is used, how it is anonymized, that an admin reviews it, and how to withdraw.
 */
export function ConsentCard() {
  const { t, tx } = useLanguage();
  const [optIn, setOptIn] = useState(false);
  const [available, setAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/consent", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        setOptIn(Boolean(j.optIn));
        setAvailable(j.available !== false);
      })
      .catch(() => setAvailable(false))
      .finally(() => setLoading(false));
  }, []);

  const change = async (next: boolean) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/consent", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ optIn: next }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not save.");
      setOptIn(next);
      setMessage(next ? "Thank you. Only scripts you mark good or copy can be used, after review." : "Turned off. Anything of yours in the example library has been removed.");
    } catch (e: any) {
      setMessage(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="sk-card p-5 sm:p-6" aria-labelledby="consent-title">
      <h2 id="consent-title" className="flex items-center gap-2 text-xl font-extrabold text-ink">
        <ShieldCheck className="h-5 w-5" aria-hidden="true" /> {t("Help improve CreatorLab")}
      </h2>
      <p className="mt-1 text-sm text-pencil">{t("Optional, and off unless you turn it on.")}</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-ink">
        <li>{t("Only scripts you mark with a thumbs up, or copy, can become examples. Thumbs down never.")}</li>
        <li>{t("Your name, email and phone numbers are removed first, and your account is never attached.")}</li>
        <li>{t("A CreatorLab admin reads every example before it is used to guide other scripts in your niche.")}</li>
        <li>{t("Nothing is used to train an AI model. Turn this off any time and your examples are removed.")}</li>
      </ul>
      {loading ? (
        <Loader2 className="mt-4 h-5 w-5 animate-spin text-pencil" />
      ) : !available ? (
        <p className="mt-4 rounded-lg bg-paper-deep p-2 text-xs text-ink">{t("This setting is being set up. Please check back later.")}</p>
      ) : (
        <label className="mt-4 flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-xl border-2 border-ink bg-white px-4">
          <span className="text-sm font-bold text-ink">{t("Use my good scripts to improve CreatorLab")}</span>
          <input
            type="checkbox"
            role="switch"
            checked={optIn}
            disabled={saving}
            onChange={(e) => change(e.target.checked)}
            className="h-5 w-5 accent-ink"
            aria-describedby="consent-title"
          />
        </label>
      )}
      {message && (
        <p role="status" className="mt-2 text-sm text-ink">
          {tx(message)}
        </p>
      )}
      <p className="mt-3 text-xs text-pencil">
        Details in the <Link href="/privacy#improvement" className="font-semibold underline">{t("Privacy Policy")}</Link>.
      </p>
    </section>
  );
}
