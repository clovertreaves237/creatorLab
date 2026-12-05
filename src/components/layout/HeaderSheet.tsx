"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";

/*
 * Header panels (bell, site theme and colours, phone menu, account menu).
 * One panel open at a time; each closes with its X button, a tap or click outside, Escape, a swipe down on phones,
 * and when the page changes. Focus stays inside while open and returns to the icon that opened it.
 */

// ---- One open header panel at a time (opening one closes the others)
let openPanelId: string | null = null;
const listeners = new Set<() => void>();
function setOpenPanel(id: string | null) {
  if (openPanelId === id) return;
  openPanelId = id;
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Open state for one header panel. Closes when the page (route) changes. */
export function useHeaderPanel() {
  const id = "hp" + useId().replace(/:/g, "");
  const open = useSyncExternalStore(subscribe, () => openPanelId === id, () => false);
  const pathname = usePathname();
  useEffect(() => {
    if (openPanelId === id) setOpenPanel(null);
  }, [pathname, id]);
  // Unmounting an open panel must not leave it marked open
  useEffect(() => () => {
    if (openPanelId === id) setOpenPanel(null);
  }, [id]);
  const setOpen = useCallback((value: boolean) => {
    if (value) setOpenPanel(id);
    else if (openPanelId === id) setOpenPanel(null);
  }, [id]);
  const toggle = useCallback(() => setOpen(openPanelId !== id), [id, setOpen]);
  return { id, open, setOpen, toggle };
}

// ---- Phone layout = bottom sheet (below 640px, Tailwind "sm")
const PHONE_QUERY = "(max-width: 639px)";
function subscribeMedia(l: () => void) {
  const m = window.matchMedia(PHONE_QUERY);
  m.addEventListener("change", l);
  return () => m.removeEventListener("change", l);
}
function useIsPhone() {
  return useSyncExternalStore(subscribeMedia, () => window.matchMedia(PHONE_QUERY).matches, () => false);
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

export function HeaderSheet({
  id,
  open,
  onClose,
  anchorRef,
  title,
  closeLabel,
  actions,
  footer,
  children,
}: {
  id: string;
  open: boolean;
  onClose: () => void;
  /** The icon button that opens the panel: focus returns to it, and on tablets/desktops the panel sits under it */
  anchorRef: RefObject<HTMLElement | null>;
  title: string;
  closeLabel: string;
  /** Extra buttons in the panel header, before the X (e.g. "Mark all read") */
  actions?: ReactNode;
  /** Always visible under the scrolling content (e.g. "See all notifications") */
  footer?: ReactNode;
  children: ReactNode;
}) {
  const phone = useIsPhone();
  // Stays mounted during the closing animation
  const [mounted, setMounted] = useState(false);
  if (open && !mounted) setMounted(true);
  const leaving = mounted && !open;

  const panelRef = useRef<HTMLDivElement>(null);
  // Latest onClose without re-running the effects below on every render
  const closeFn = useRef(onClose);
  useEffect(() => {
    closeFn.current = onClose;
  }, [onClose]);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [pos, setPos] = useState<{ top: number; right: number; headerBottom: number } | null>(null);

  // Every size: a floating card that drops down from the top, under its icon (phones: 16px from the screen edges)
  useLayoutEffect(() => {
    if (!mounted) return;
    const place = () => {
      const r = anchorRef.current?.getBoundingClientRect();
      // Its icon was hidden (e.g. the window grew past the phone menu): close instead of floating in a corner
      if (r && r.width === 0) return closeFn.current();
      if (!r) return;
      const headerBottom = Math.round(anchorRef.current?.closest("header")?.getBoundingClientRect().bottom ?? r.bottom);
      setPos({
        top: Math.round(r.bottom + 10),
        right: phone ? 16 : Math.max(12, Math.round(window.innerWidth - r.right - 8)),
        headerBottom,
      });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [mounted, phone, anchorRef]);

  // Focus moves into the panel on open and back to the icon on close; Escape closes; Tab stays inside
  useEffect(() => {
    if (!open) return;
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeFn.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const items = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = panelRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // Back to the icon, unless the user already moved on (e.g. tapped a link that navigates)
      if (anchor && (!document.activeElement || document.activeElement === document.body || panel?.contains(document.activeElement))) {
        anchor.focus({ preventScroll: true });
      }
    };
  }, [open, anchorRef]);

  // A click or tap anywhere outside closes it (pointer events also fire for taps on iPhones, unlike mousedown on
  // non-clickable areas). Header panel icons handle themselves, so one tap switches panels.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target || panelRef.current?.contains(target) || target.closest("[data-header-panel-trigger]")) return;
      closeFn.current();
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Phones: the page behind the sheet does not scroll; the previous values come back on close (no stuck scroll)
  useEffect(() => {
    if (!open || !phone) return;
    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.overflow, body: body.style.overflow };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    return () => {
      html.style.overflow = prev.html;
      body.style.overflow = prev.body;
    };
  }, [open, phone]);

  // Phones: swipe the panel's title bar up to close (it came down from the top)
  const drag = useRef<{ y: number; t: number; dy: number; pointer: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (!phone || (e.target as HTMLElement).closest("button, a, input")) return;
    drag.current = { y: e.clientY, t: Date.now(), dy: 0, pointer: e.pointerId };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (panelRef.current) panelRef.current.style.transition = "none";
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId || !panelRef.current) return;
    d.dy = Math.min(0, e.clientY - d.y);
    panelRef.current.style.transform = `translateY(${d.dy}px)`;
    panelRef.current.style.opacity = String(Math.max(0.4, 1 + d.dy / 200));
  };
  const onPointerEnd = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = null;
    const panel = panelRef.current;
    if (!panel) return;
    const up = -d.dy;
    const fast = up > 30 && up / Math.max(1, Date.now() - d.t) > 0.5;
    panel.style.transition = "transform 160ms ease-out, opacity 160ms ease-out";
    if (up > 60 || fast) {
      panel.dataset.swiped = "true";
      panel.style.transform = "translateY(-40px)";
      panel.style.opacity = "0";
      onClose();
    } else {
      panel.style.transform = "";
      panel.style.opacity = "";
    }
  };

  if (!mounted || typeof document === "undefined") return null;

  const titleId = `${id}-title`;
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[60]" data-header-sheet={id}>
      {/* Phones: a light tint over the page below the header (the header stays usable). A tap on it closes the panel
          (document listener above) without pressing what is underneath. The panel unmounts when its fade-out ends. */}
      <div
        aria-hidden="true"
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && leaving) setMounted(false);
        }}
        className={`absolute inset-x-0 bottom-0 ${phone ? "pointer-events-auto bg-ink/15" : ""} ${leaving ? "sk-sheet-backdrop-out" : "sk-sheet-backdrop-in"}`}
        style={{ top: phone && pos ? pos.headerBottom : 0 }}
      />
      <div
        ref={panelRef}
        id={id}
        role="dialog"
        aria-modal={phone ? "true" : undefined}
        aria-labelledby={titleId}
        className={`pointer-events-auto absolute flex flex-col overflow-hidden rounded-2xl border-2 border-ink bg-white text-left shadow-note ${
          phone ? "w-[min(22rem,calc(100vw-2rem))]" : "w-[22rem] max-w-[calc(100vw-1.5rem)]"
        } ${leaving ? "sk-pop-out" : "sk-pop-in"}`}
        style={
          pos
            ? {
                top: pos.top,
                right: pos.right,
                // Ends above the visible bottom (100dvh), so nothing hides behind Safari's floating bar
                maxHeight: phone ? `calc(100dvh - ${pos.top + 16}px)` : `min(36rem, calc(100dvh - ${pos.top + 16}px))`,
              }
            : { visibility: "hidden" }
        }
      >
        <div
          className={`shrink-0 border-b border-line ${phone ? "touch-none cursor-grab" : ""}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
        >
          <div className="flex items-center gap-2 py-1 pl-4 pr-1.5">
            <h2 id={titleId} className="min-w-0 flex-1 truncate text-sm font-bold text-ink">
              {title}
            </h2>
            {actions}
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              title={closeLabel}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-ink/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <X className="h-5 w-5" strokeWidth={2.5} />
            </button>
          </div>
        </div>
        <div className="sk-thin-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="shrink-0 border-t border-line">{footer}</div>}
      </div>
    </div>,
    document.body
  );
}
