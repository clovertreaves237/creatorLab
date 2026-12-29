"use client";

import { forwardRef } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Design system buttons (2026-12 redesign).
 * primary   solid ink, white text: the one main action in a view
 * secondary 2px ink outline: the confident CreatorLab outline, for other actions
 * highlight yellow fill + ink outline: the learning layer ("Why this worked")
 * ghost     no outline: low-emphasis actions in rows and menus
 * Sizes: sm 36px (dense desktop rows only), md 44px (default, the minimum tap target), lg 52px.
 */
export type ButtonVariant = "primary" | "secondary" | "highlight" | "ghost";
export type ButtonSize = "sm" | "md" | "lg";

const BASE =
  "inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-control font-bold " +
  "transition-[background-color,color,border-color,transform] duration-1 ease-out active:translate-y-px " +
  "disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-paper";

const VARIANT: Record<ButtonVariant, string> = {
  primary: "bg-ink text-white border-2 border-ink hover:bg-ink-soft",
  secondary: "bg-white text-ink border-2 border-ink hover:bg-paper-deep",
  highlight: "bg-hl-yellow text-ink border-2 border-ink hover:bg-hl-tape",
  ghost: "bg-transparent text-ink border-2 border-transparent hover:bg-ink/[0.06]",
};

const SIZE: Record<ButtonSize, string> = {
  sm: "h-9 px-3 text-small",
  md: "h-11 px-4 text-small",
  lg: "h-[52px] px-6 text-body",
};

/** Class string for links styled as buttons (Next <Link className={buttonClass(...)}>). */
export function buttonClass({ variant = "secondary", size = "md", className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string } = {}) {
  return cn(BASE, VARIANT[variant], SIZE[size], className);
}

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", loading = false, className, children, disabled, type = "button", ...rest },
  ref
) {
  return (
    <button ref={ref} type={type} disabled={disabled || loading} aria-busy={loading || undefined} className={buttonClass({ variant, size, className })} {...rest}>
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: icon-only buttons need a spoken name. */
  label: string;
  variant?: ButtonVariant;
  size?: "sm" | "md";
  /** Pressed state for toggles (Save). */
  pressed?: boolean;
}

/** Square icon button, 44px by default (36px "sm" only in dense desktop rows). */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, variant = "ghost", size = "md", pressed, className, children, type = "button", ...rest },
  ref
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      aria-pressed={pressed}
      className={cn(BASE, VARIANT[variant], size === "sm" ? "h-9 w-9" : "h-11 w-11", "px-0", pressed && "bg-ink text-white border-ink hover:bg-ink-soft", className)}
      {...rest}
    >
      {children}
    </button>
  );
});
