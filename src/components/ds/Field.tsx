"use client";

import { forwardRef, useId } from "react";
import { cn } from "@/lib/utils";

/** Inputs, textareas, segmented tabs and filter chips (2026-12 redesign). */

const CONTROL =
  "w-full rounded-control border-2 border-ink/80 bg-white px-3.5 text-body text-ink placeholder:text-pencil-light " +
  "transition-colors duration-1 hover:border-ink focus:border-ink focus:outline-none focus:ring-2 focus:ring-accent/40 " +
  "disabled:opacity-50 aria-[invalid=true]:border-danger";

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(CONTROL, "h-11", className)} {...rest} />;
});

export const Textarea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, ...rest }, ref) {
  return <textarea ref={ref} className={cn(CONTROL, "min-h-[88px] py-2.5", className)} {...rest} />;
});

/** Label + control + hint or error, wired for screen readers. `children` receives the ids. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
}: {
  label: string;
  hint?: string;
  error?: string | null;
  children: (ids: { id: string; describedBy?: string; invalid: boolean }) => React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const noteId = `${id}-note`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={id} className="block text-small font-bold text-ink">
        {label}
      </label>
      {children({ id, describedBy: hint || error ? noteId : undefined, invalid: Boolean(error) })}
      {(error || hint) && (
        <p id={noteId} role={error ? "alert" : undefined} className={cn("text-caption", error ? "font-semibold text-danger" : "text-pencil")}>
          {error || hint}
        </p>
      )}
    </div>
  );
}

/** Segmented control: two to four mutually exclusive views (Feed / Watch, YouTube / TikTok). */
export function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; icon?: React.ReactNode }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className={cn("inline-flex rounded-control border-2 border-ink bg-white p-1", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-[calc(var(--r-control)-4px)] px-3 text-small font-bold transition-colors duration-1",
              on ? "bg-ink text-white" : "text-pencil hover:text-ink"
            )}
          >
            {o.icon}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Horizontal filter chips that scroll sideways on phones (never wrap into a wall). */
export function Chips<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: React.ReactNode; count?: number }[];
  label: string;
  className?: string;
}) {
  return (
    <div role="toolbar" aria-label={label} className={cn("-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden", className)}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 px-3.5 text-small font-bold transition-colors duration-1",
              on ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-ink"
            )}
          >
            {o.label}
            {typeof o.count === "number" && <span className={cn("tabular-nums", on ? "text-white/70" : "text-pencil")}>{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
