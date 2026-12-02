"use client";

import { useEffect, useState } from "react";
import { DURATION, formatDuration, parseDurationInput, wordBudget } from "@/lib/chat/config";

/**
 * Script length: quick presets (each shown once) + a custom field that takes seconds or minutes
 * ("45", "90s", "3m", "1:30", "15 min"). 15 seconds to 30 minutes. Shows the estimated runtime and words.
 */
export function DurationPicker({ value, onChange }: { value: number; onChange: (seconds: number) => void }) {
  const isPreset = (DURATION.presets as readonly number[]).includes(value);
  const [custom, setCustom] = useState(isPreset ? "" : formatDuration(value));
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    if ((DURATION.presets as readonly number[]).includes(value)) setCustom("");
  }, [value]);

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
  };

  const words = wordBudget(value);
  return (
    <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Script length">
      <span className="text-[11px] font-bold uppercase tracking-wide text-pencil">Length</span>
      {DURATION.presets.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-pressed={value === p}
          className={`min-h-[36px] rounded-lg border-2 px-2.5 text-xs font-bold tabular-nums transition-colors ${
            value === p ? "border-ink bg-ink text-white" : "border-ink bg-white text-ink hover:bg-paper-deep"
          }`}
        >
          {formatDuration(p)}
        </button>
      ))}
      <label className="flex items-center gap-1">
        <span className="sr-only">Custom length in seconds or minutes, for example 45, 3m or 15 min</span>
        <input
          type="text"
          inputMode="text"
          enterKeyHint="done"
          autoComplete="off"
          spellCheck={false}
          value={custom}
          placeholder="Custom: 3m"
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
      <span className="text-[11px] tabular-nums text-pencil" aria-live="polite">
        {invalid ? (
          <span className="text-red-700">Use 15s to 30 min, e.g. 45, 3m, 1:30</span>
        ) : (
          <>
            ~{formatDuration(value)} runtime · {words.min}–{words.max} words
          </>
        )}
      </span>
    </div>
  );
}
