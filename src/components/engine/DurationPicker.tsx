"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { DURATION, formatDuration, parseDurationInput, wordBudget } from "@/lib/chat/config";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Script length: quick presets (each shown once) + a custom field that takes seconds or minutes
 * ("45", "90s", "3m", "1:30", "15 min"). 15 seconds to 30 minutes. Shows the estimated runtime and words.
 * Phones: one compact "1 min" button that opens the choices above the box (keeps the message box small).
 * Wider screens: the presets inline.
 */
export function DurationPicker({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const { t } = useLanguage();
  const isPreset = (DURATION.presets as readonly number[]).includes(value);
  const [custom, setCustom] = useState(isPreset ? "" : formatDuration(value));
  const [invalid, setInvalid] = useState(false);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if ((DURATION.presets as readonly number[]).includes(value)) setCustom("");
  }, [value]);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("touchstart", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("touchstart", close);
    };
  }, [open]);

  const commit = (raw: string) => {
    const parsed = parseDurationInput(raw);
    if (!raw.trim()) {
      setInvalid(false);
      return;
    }
    if (parsed === null || parsed < DURATION.minSeconds || parsed > DURATION.maxSeconds) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    onChange(parsed);
    setOpen(false);
  };

  const words = wordBudget(value);
  const presetButtons = (onPick?: () => void) =>
    DURATION.presets.map((p) => (
      <button
        key={p}
        type="button"
        onClick={() => {
          onChange(p);
          onPick?.();
        }}
        aria-pressed={value === p}
        className={`min-h-[36px] rounded-lg border-2 px-2.5 text-xs font-bold tabular-nums transition-colors ${
          value === p ? "border-ink bg-ink text-white" : "border-ink bg-white text-ink hover:bg-paper-deep"
        }`}
      >
        {formatDuration(p)}
      </button>
    ));
  const customField = (
    <label className="flex items-center gap-1">
      <span className="sr-only">{t("Custom length in seconds or minutes, for example 45, 3m or 15 min")}</span>
      <input
        type="text"
        inputMode="text"
        enterKeyHint="done"
        autoComplete="off"
        spellCheck={false}
        value={custom}
        placeholder={t("Custom: 3m")}
        onChange={(e) => {
          setCustom(e.target.value);
          setInvalid(false);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit((e.target as HTMLInputElement).value);
          }
        }}
        aria-invalid={invalid}
        className={`min-h-[36px] w-24 rounded-lg border-2 px-2 text-xs font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-accent/40 ${
          !isPreset ? "border-ink bg-ink text-white placeholder:text-white/70" : "border-ink bg-white text-ink placeholder:text-pencil-light"
        } ${invalid ? "border-red-700" : ""}`}
      />
    </label>
  );
  const info = (
    <span className="text-[11px] tabular-nums text-pencil" aria-live="polite">
      {invalid ? <span className="text-red-700">{t("Use 15s to 30 min, e.g. 45, 3m, 1:30")}</span> : <>~{formatDuration(value)} runtime · {words.min}–{words.max} words</>}
    </span>
  );

  return (
    <div ref={boxRef} className="relative min-w-0" role="group" aria-label={t("Script length")}>
      {/* Phones: one compact button; the choices open above the box */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex min-h-[44px] items-center gap-1 rounded-full border-2 border-ink bg-white px-3 text-xs font-bold tabular-nums text-ink sm:hidden"
      >
        <span className="font-semibold text-pencil">{t("Length")}</span> {formatDuration(value)}
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 z-20 mb-2 w-[min(20rem,calc(100vw-2.5rem))] rounded-xl border-2 border-ink bg-white p-3 sm:hidden">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-pencil">{t("Script length")}</p>
          <div className="flex flex-wrap gap-1.5">{presetButtons(() => setOpen(false))}</div>
          <div className="mt-2 flex items-center gap-2">
            {customField}
            {info}
          </div>
        </div>
      )}

      {/* Wider screens: inline */}
      <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
        <span className="text-[11px] font-bold uppercase tracking-wide text-pencil">{t("Length")}</span>
        {presetButtons()}
        {customField}
        {info}
      </div>
    </div>
  );
}
