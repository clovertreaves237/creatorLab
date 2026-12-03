"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, SlidersHorizontal, Trash2 } from "lucide-react";
import { ONBOARDING_OPTIONS } from "@/lib/constants/onboarding";
import { useLanguage } from "@/components/i18n/LanguageProvider";

type Form = {
  user_type: string;
  experience_level: string;
  platforms: string[];
  goals: string[];
  content_language: string;
  country: string;
  city: string;
  audience: string;
  content_style: string;
};
const EMPTY: Form = { user_type: "", experience_level: "", platforms: [], goals: [], content_language: "", country: "", city: "", audience: "", content_style: "" };

/**
 * "Your personalization": the facts the Creator Engine uses on every request (Phase 3).
 * View, edit and clear. Nothing here is required; anything left empty is simply not used.
 */
export function PersonalizationCard() {
  const { t, tx } = useLanguage();
  const [form, setForm] = useState<Form>(EMPTY);
  const [extended, setExtended] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const load = () =>
    fetch("/api/personalization", { cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        const p = j.personalization || {};
        setExtended(Boolean(j.extended));
        setForm({
          user_type: p.user_type || "",
          experience_level: p.experience_level || "",
          platforms: Array.isArray(p.platforms) ? p.platforms : [],
          goals: Array.isArray(p.goals) ? p.goals : [],
          content_language: p.content_language || "",
          country: p.country || "",
          city: p.city || "",
          audience: p.audience || "",
          content_style: p.content_style || "",
        });
      })
      .catch(() => setMessage({ ok: false, text: "Could not load your personalization." }))
      .finally(() => setLoading(false));
  useEffect(() => {
    load();
  }, []);

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setMessage(null);
  };
  const toggle = (k: "platforms" | "goals", v: string) => set(k, form[k].includes(v) ? form[k].filter((x) => x !== v) : [...form[k], v]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/personalization", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const j = await res.json().catch(() => ({}));
      setMessage({ ok: res.ok, text: res.ok ? j.message : j.error || "Could not save." });
    } finally {
      setSaving(false);
    }
  };

  const clear = async () => {
    setSaving(true);
    try {
      const res = await fetch("/api/personalization", { method: "DELETE" });
      if (res.ok) {
        setForm(EMPTY);
        setMessage({ ok: true, text: "Cleared. The Creator Engine now only uses your niche." });
      } else setMessage({ ok: false, text: "Could not clear it. Please try again." });
    } finally {
      setSaving(false);
      setConfirmClear(false);
    }
  };

  const chip = (active: boolean) =>
    `min-h-[40px] rounded-full border-2 border-ink px-3 text-sm font-semibold ${active ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`;
  const select = "sk-input min-h-[44px] w-full text-sm";

  if (loading) {
    return (
      <section className="sk-card p-6">
        <Loader2 className="h-5 w-5 animate-spin text-pencil" />
      </section>
    );
  }

  return (
    <section className="sk-card p-5 sm:p-6" aria-labelledby="personalization-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="personalization-title" className="flex items-center gap-2 text-xl font-extrabold text-ink">
            <SlidersHorizontal className="h-5 w-5" aria-hidden="true" /> {t("Your personalization")}
          </h2>
          <p className="mt-1 max-w-xl text-sm text-pencil">
            The Creator Engine reads this on every message, so its ideas and scripts fit you. Everything is optional; empty fields are not used.
          </p>
        </div>
      </div>

      <form onSubmit={save} className="mt-5 grid gap-5 sm:grid-cols-2">
        <label className="block text-sm font-bold text-ink">
          {t("Which best describes you?")}
          <select className={`${select} mt-1`} value={form.user_type} onChange={(e) => set("user_type", e.target.value)}>
            <option value="">{t("Not set")}</option>
            {ONBOARDING_OPTIONS.userType.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-bold text-ink">
          {t("Experience level")}
          <select className={`${select} mt-1`} value={form.experience_level} onChange={(e) => set("experience_level", e.target.value)}>
            <option value="">{t("Not set")}</option>
            {ONBOARDING_OPTIONS.experience.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label} ({o.hint})
              </option>
            ))}
          </select>
        </label>

        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-bold text-ink">{t("Where you post")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ONBOARDING_OPTIONS.platforms.map((o) => (
              <button key={o.value} type="button" aria-pressed={form.platforms.includes(o.value)} onClick={() => toggle("platforms", o.value)} className={chip(form.platforms.includes(o.value))}>
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-bold text-ink">{t("Your goals")}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {ONBOARDING_OPTIONS.goals.map((o) => (
              <button key={o.value} type="button" aria-pressed={form.goals.includes(o.value)} onClick={() => toggle("goals", o.value)} className={chip(form.goals.includes(o.value))}>
                {o.label}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="block text-sm font-bold text-ink sm:col-span-2">
          {t("Your audience")}
          <textarea
            className="sk-input mt-1 w-full resize-none text-sm"
            rows={2}
            maxLength={300}
            disabled={!extended}
            value={form.audience}
            onChange={(e) => set("audience", e.target.value)}
            placeholder={t("e.g. Students in Buea who want cheap phone repairs; small business owners on WhatsApp")}
            spellCheck
            autoCorrect="on"
            autoCapitalize="sentences"
          />
          <span className="text-xs font-normal text-pencil">{form.audience.length}/300 · {t("who you make videos for")}</span>
        </label>

        <label className="block text-sm font-bold text-ink sm:col-span-2">
          {t("Your content style")}
          <textarea
            className="sk-input mt-1 w-full resize-none text-sm"
            rows={2}
            maxLength={300}
            disabled={!extended}
            value={form.content_style}
            onChange={(e) => set("content_style", e.target.value)}
            placeholder={t("e.g. Funny and fast, Pidgin mixed with English, talking to camera, no music")}
            spellCheck
            autoCorrect="on"
            autoCapitalize="sentences"
          />
          <span className="text-xs font-normal text-pencil">{form.content_style.length}/300 · {t("tone, language mix, format")}</span>
        </label>
        {!extended && (
          <p className="rounded-lg bg-paper-deep p-2 text-xs text-ink sm:col-span-2">{t("Audience and content style switch on after an admin applies the latest database update.")}</p>
        )}

        <label className="block text-sm font-bold text-ink">
          {t("Language you create in")}
          <select className={`${select} mt-1`} value={form.content_language} onChange={(e) => set("content_language", e.target.value)}>
            <option value="">{t("Not set")}</option>
            {ONBOARDING_OPTIONS.language.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-bold text-ink">
            {t("City")}
            <input className="sk-input mt-1 min-h-[44px] w-full text-sm" maxLength={60} value={form.city} onChange={(e) => set("city", e.target.value)} placeholder={t("Buea")} autoCapitalize="words" autoComplete="address-level2" />
          </label>
          <label className="block text-sm font-bold text-ink">
            {t("Country")}
            <input className="sk-input mt-1 min-h-[44px] w-full text-sm" maxLength={60} value={form.country} onChange={(e) => set("country", e.target.value)} placeholder={t("Cameroon")} autoCapitalize="words" autoComplete="country-name" />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 sm:col-span-2">
          {confirmClear ? (
            <span className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-semibold text-ink">{t("Clear all of this?")}</span>
              <button type="button" onClick={clear} disabled={saving} className="min-h-[40px] rounded-lg bg-red-700 px-3 text-xs font-bold text-white">
                {t("Yes, clear it")}
              </button>
              <button type="button" onClick={() => setConfirmClear(false)} className="sk-btn min-h-[40px] px-3 text-xs">
                {t("Keep it")}
              </button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmClear(true)} className="sk-btn-ghost flex min-h-[44px] items-center gap-1.5 text-sm text-red-700">
              <Trash2 className="h-4 w-4" /> {t("Clear my personalization")}
            </button>
          )}
          <button type="submit" disabled={saving} className="sk-btn-ink flex min-h-[44px] items-center gap-1.5 px-5 text-sm">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Save
          </button>
        </div>
        {message && (
          <p role="status" className={`text-sm sm:col-span-2 ${message.ok ? "text-score" : "text-red-700"}`}>
            {tx(message.text)}
          </p>
        )}
      </form>
    </section>
  );
}
