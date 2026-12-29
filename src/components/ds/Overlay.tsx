"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useDismiss } from "@/components/ui/useDismiss";
import { IconButton } from "./Button";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Modal and Sheet (2026-12 redesign). Both close every way: the X button, a tap outside, Escape, the phone's
 * Back button (useDismiss), and the Sheet also with a swipe down on phones. Focus moves into the window when it
 * opens and back to where it was when it closes.
 *
 * Sheet = a bottom sheet on phones and a side panel on wider screens (comments, "Why this worked", share).
 * Header panels (bell, palette, menu, niche switcher) are NOT sheets: they stay floating cards from the top.
 */

const MD = "(min-width: 768px)";

/** True on screens 768px and wider; follows live changes (folding / unfolding a phone). */
export function useIsWide() {
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(MD);
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return wide;
}

/** Keeps focus inside `ref` while open; restores the previously focused element on close. */
function useFocusTrap(open: boolean, ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null;
    const el = ref.current;
    const focusables = () =>
      Array.from(el?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),textarea,input,select,[tabindex]:not([tabindex="-1"])') || []).filter(
        (n) => n.offsetParent !== null
      );
    const t = window.setTimeout(() => (el?.querySelector<HTMLElement>("[data-autofocus]") || focusables()[0] || el)?.focus(), 30);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab" || !el) return;
      const list = focusables();
      if (list.length === 0) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
      before?.focus?.();
    };
  }, [open, ref]);
}

function Portal({ children }: { children: React.ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => setEl(document.body), []);
  return el ? createPortal(children, el) : null;
}

interface OverlayProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /** Hide the visible title (still read by screen readers). */
  hideTitle?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function Modal({ open, onClose, title, hideTitle, children, footer, className }: OverlayProps) {
  const { t } = useLanguage();
  const close = useDismiss(open, onClose);
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(open, panel);
  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/45 p-0 sm:items-center sm:p-6 sk-sheet-backdrop-in" onMouseDown={(e) => e.target === e.currentTarget && close()}>
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className={cn("ds-rise flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-card bg-white shadow-e2 outline-none sm:rounded-card", className)}
        >
          <div className="flex items-center gap-3 border-b border-line px-5 py-3">
            <h2 className={cn("min-w-0 flex-1 truncate text-title", hideTitle && "sr-only")}>{title}</h2>
            <IconButton label={t("Close")} onClick={close} className="-mr-2 ml-auto">
              <X className="h-5 w-5" strokeWidth={2.5} />
            </IconButton>
          </div>
          <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

export function Sheet({ open, onClose, title, hideTitle, children, footer, className }: OverlayProps) {
  const { t } = useLanguage();
  const close = useDismiss(open, onClose);
  const panel = useRef<HTMLDivElement>(null);
  const wide = useIsWide();
  useFocusTrap(open, panel);

  // Swipe down to close (phones): drag the handle or the header
  const [drag, setDrag] = useState(0);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!open) setDrag(0);
  }, [open]);
  const onTouchStart = (e: React.TouchEvent) => {
    if (wide) return;
    start.current = e.touches[0].clientY;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (start.current === null) return;
    setDrag(Math.max(0, e.touches[0].clientY - start.current));
  };
  const onTouchEnd = () => {
    if (start.current === null) return;
    start.current = null;
    if (drag > 90) close();
    else setDrag(0);
  };

  if (!open) return null;
  return (
    <Portal>
      <div className="fixed inset-0 z-[60] bg-ink/45 sk-sheet-backdrop-in" onMouseDown={(e) => e.target === e.currentTarget && close()}>
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          style={!wide && drag ? { transform: `translateY(${drag}px)`, transition: "none" } : undefined}
          className={cn(
            "absolute flex flex-col bg-white shadow-e2 outline-none",
            wide
              ? "ds-slide-left inset-y-0 right-0 w-[min(440px,100vw)] border-l border-line"
              : "ds-rise inset-x-0 bottom-0 max-h-[88dvh] rounded-t-card pb-[env(safe-area-inset-bottom)]",
            className
          )}
        >
          <div onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd} className="shrink-0 touch-none">
            {!wide && <span aria-hidden className="mx-auto mt-2 block h-1.5 w-10 rounded-full bg-line" />}
            <div className="flex items-center gap-3 border-b border-line px-5 py-2.5">
              <h2 className={cn("min-w-0 flex-1 truncate text-title", hideTitle && "sr-only")}>{title}</h2>
              <IconButton label={t("Close")} onClick={close} className="-mr-2 ml-auto">
                <X className="h-5 w-5" strokeWidth={2.5} />
              </IconButton>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          {footer && <div className="shrink-0 border-t border-line px-5 py-3">{footer}</div>}
        </div>
      </div>
    </Portal>
  );
}

/** Overflow menu ("..."): curator / admin actions and other rare actions. Closes on outside tap and Escape. */
export function Menu({ label, trigger, items }: { label: string; trigger: React.ReactNode; items: { label: string; icon?: React.ReactNode; onSelect: () => void; danger?: boolean }[] }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <IconButton label={label} aria-haspopup="menu" aria-expanded={open} onClick={(e) => (e.stopPropagation(), setOpen((o) => !o))}>
        {trigger}
      </IconButton>
      {open && (
        <div role="menu" className="sk-pop-in absolute right-0 top-full z-40 mt-1 min-w-[180px] overflow-hidden rounded-control border border-line bg-white py-1 shadow-e2">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitem"
              onClick={(e) => {
                e.stopPropagation();
                setOpen(false);
                it.onSelect();
              }}
              className={cn("flex h-11 w-full items-center gap-2.5 px-4 text-left text-small font-semibold hover:bg-paper-deep", it.danger ? "text-danger" : "text-ink")}
            >
              {it.icon}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
