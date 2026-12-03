"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, Cpu, Loader2, RotateCcw, XCircle } from "lucide-react";

type Settings = { baseUrl: string; primaryModel: string; fallbackModel: string; analysisModel: string };
type Info = {
  current: Settings;
  defaults: Settings;
  stored: Record<keyof Settings, boolean>;
  ready: boolean;
  setupMessage: string | null;
  keyConfigured: boolean;
  keyHint: string | null;
  canChangeAddress: boolean;
};
type TestResult = { model: string; ok: boolean; ms: number; message: string };

const FIELDS: Array<{ k: keyof Settings; label: string; hint: string }> = [
  { k: "primaryModel", label: "Main model", hint: "Chat replies, scripts, background sounds and topic search try this first." },
  { k: "fallbackModel", label: "Backup model", hint: "Used when the main model is busy or fails." },
  { k: "analysisModel", label: "\"Why this worked\" model", hint: "Must be able to watch YouTube videos (a Gemini model that reads video)." },
];

/**
 * Admin portal > AI model & key: which AI address and models CreatorLab uses. Any admin can change the models;
 * only the super admin can change the address (the server's secret key is sent to it). New values are saved only
 * after they answered a live test; the site switches within a minute. Every change is in the audit log.
 */
export function AiModelPanel() {
  const [info, setInfo] = useState<Info | null>(null);
  const [form, setForm] = useState<Settings | null>(null);
  const [available, setAvailable] = useState<string[]>([]);
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [busy, setBusy] = useState<"test" | "save" | "reset" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const load = async () => {
    const res = await fetch("/api/admin/ai", { cache: "no-store" });
    const j = await res.json().catch(() => null);
    if (res.ok && j) {
      setInfo(j);
      setForm(j.current);
    } else setMessage({ ok: false, text: j?.error || "Could not load the AI settings." });
  };
  useEffect(() => {
    load();
  }, []);

  const changed = info && form ? (Object.keys(form) as Array<keyof Settings>).some((k) => form[k].trim() !== info.current[k]) : false;
  const addressChanged = Boolean(info && form && form.baseUrl.trim().replace(/\/+$/, "") !== info.current.baseUrl);

  const test = async () => {
    if (!form) return;
    setBusy("test");
    setMessage(null);
    setResults(null);
    try {
      const res = await fetch("/api/admin/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ baseUrl: form.baseUrl, models: [...new Set([form.primaryModel, form.fallbackModel, form.analysisModel])] }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "The test could not run.");
      setResults(j.results || []);
      setAvailable(j.available || []);
    } catch (e: any) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!form) return;
    setBusy("save");
    setMessage(null);
    try {
      const res = await fetch("/api/admin/ai", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (Array.isArray(j.failed)) setResults(j.failed);
        throw new Error(j.error || "Could not save.");
      }
      setMessage({ ok: true, text: j.saved ? "Saved. Every part of CreatorLab uses the new settings within a minute." : j.message || "Nothing changed." });
      await load();
    } catch (e: any) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy(null);
    }
  };

  const reset = async () => {
    setBusy("reset");
    setMessage(null);
    try {
      const res = await fetch("/api/admin/ai", { method: "DELETE" });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "Could not reset.");
      setMessage({ ok: true, text: j.addressKept ? "Models are back to the defaults (the address can only be reset by the super admin)." : "Back to the default address and models." });
      setResults(null);
      await load();
    } catch (e: any) {
      setMessage({ ok: false, text: e.message });
    } finally {
      setBusy(null);
      setConfirmReset(false);
    }
  };

  if (!info || !form) {
    return (
      <section className="sk-card p-6">
        {message ? <p className="text-sm text-red-700">{message.text}</p> : <Loader2 className="h-5 w-5 animate-spin text-pencil" />}
      </section>
    );
  }

  return (
    <section className="sk-card space-y-5 p-6" aria-labelledby="ai-model-title">
      <div>
        <h3 id="ai-model-title" className="flex items-center gap-2 font-bold text-ink">
          <Cpu className="h-4 w-4" /> AI address and models
        </h3>
        <p className="max-w-3xl text-sm text-pencil">
          Change the model or the API address without a code change. New values are tested live before they are saved, and the whole site switches within a
          minute. The address must speak the Gemini API (generateContent); moving to a different kind of AI provider needs a code change.
        </p>
      </div>

      {info.setupMessage && <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">{info.setupMessage}</p>}
      {!info.keyConfigured && (
        <p className="rounded-lg border-2 border-ink bg-hl-yellow p-3 text-sm text-ink">No API key on the server (GEMINI_API_KEY). Add it in the hosting settings first.</p>
      )}

      <label className="block text-xs font-bold text-ink">
        API address {info.stored.baseUrl ? "" : "(default)"}
        <input
          className="sk-input mt-1 w-full font-normal"
          value={form.baseUrl}
          onChange={(e) => setForm({ ...form, baseUrl: e.target.value })}
          disabled={!info.canChangeAddress}
          inputMode="url"
          spellCheck={false}
        />
        <span className="mt-1 block font-normal text-pencil">
          {info.canChangeAddress
            ? "Super admin only. The server's secret API key is sent to this address, so use only an address you trust (https)."
            : "Only the super admin can change the address."}
        </span>
      </label>
      {addressChanged && (
        <p className="flex items-start gap-2 rounded-lg border-2 border-ink bg-paper-deep p-3 text-sm text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" /> Testing or saving sends the server&apos;s secret API key ({info.keyHint}) to this new address. If the new
          provider needs a different key, change GEMINI_API_KEY in the hosting settings first.
        </p>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        {FIELDS.map(({ k, label, hint }) => (
          <label key={k} className="block text-xs font-bold text-ink">
            {label} {info.stored[k] ? "" : "(default)"}
            <input
              className="sk-input mt-1 w-full font-normal"
              value={form[k]}
              onChange={(e) => setForm({ ...form, [k]: e.target.value })}
              list="ai-available-models"
              spellCheck={false}
            />
            <span className="mt-1 block font-normal text-pencil">{hint}</span>
          </label>
        ))}
        <datalist id="ai-available-models">
          {available.map((m) => (
            <option key={m} value={m} />
          ))}
        </datalist>
      </div>
      {available.length > 0 && <p className="text-xs text-pencil">{available.length} models offered at this address: start typing in a model field to pick one.</p>}

      {results && (
        <ul className="space-y-1.5 rounded-xl border-2 border-ink bg-white p-3 text-sm" aria-label="Test results">
          {results.map((r) => (
            <li key={r.model} className="flex items-start gap-2">
              {r.ok ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-score" /> : <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-700" />}
              <span>
                <strong>{r.model}</strong>: {r.ok ? `answered in ${(r.ms / 1000).toFixed(1)} s` : r.message}
              </span>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={test} disabled={Boolean(busy) || !info.keyConfigured} className="sk-btn flex min-h-[44px] items-center gap-1.5 px-4 text-sm">
          {busy === "test" && <Loader2 className="h-4 w-4 animate-spin" />} Test connection
        </button>
        <button type="button" onClick={save} disabled={Boolean(busy) || !changed || !info.ready || !info.keyConfigured} className="sk-btn-ink flex min-h-[44px] items-center gap-1.5 px-5 text-sm disabled:opacity-40">
          {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />} Test and save
        </button>
        {confirmReset ? (
          <span className="flex flex-wrap items-center gap-2 text-sm">
            Back to {info.defaults.primaryModel} / {info.defaults.fallbackModel} / {info.defaults.analysisModel}?
            <button type="button" onClick={reset} disabled={Boolean(busy)} className="sk-btn-ink min-h-[40px] px-3 text-xs">
              Yes, reset
            </button>
            <button type="button" onClick={() => setConfirmReset(false)} className="sk-btn min-h-[40px] px-3 text-xs">
              Keep
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmReset(true)} disabled={Boolean(busy) || !info.ready} className="sk-btn-ghost flex min-h-[44px] items-center gap-1.5 text-sm">
            <RotateCcw className="h-4 w-4" /> Reset to defaults
          </button>
        )}
      </div>
      {message && (
        <p role="status" className={`text-sm ${message.ok ? "text-score" : "text-red-700"}`}>
          {message.text}
        </p>
      )}
    </section>
  );
}
