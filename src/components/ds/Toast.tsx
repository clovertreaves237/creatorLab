"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Check, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Toasts (2026-12 redesign): short confirmations such as "Link copied" or "Now viewing Branding & Marketing".
 * One at a time, read out by screen readers, gone after ~3 seconds, never covering the bottom navigation.
 */
type Tone = "success" | "info" | "error";
interface ToastItem {
  id: number;
  message: string;
  tone: Tone;
}
const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => {});

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<ToastItem | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((message: string, tone: Tone = "success") => {
    if (timer.current) clearTimeout(timer.current);
    setToast({ id: Date.now(), message, tone });
    timer.current = setTimeout(() => setToast(null), tone === "error" ? 5000 : 2800);
  }, []);
  const Icon = toast?.tone === "error" ? AlertTriangle : toast?.tone === "info" ? Info : Check;
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(80px+env(safe-area-inset-bottom))] z-[70] flex justify-center px-4 lg:bottom-[calc(16px+env(safe-area-inset-bottom))]">
        {toast && (
          <div key={toast.id} className="ds-rise pointer-events-auto flex max-w-[min(92vw,420px)] items-center gap-2.5 rounded-full bg-ink px-4 py-2.5 text-small font-semibold text-white shadow-e2">
            <Icon className={cn("h-4 w-4 shrink-0", toast.tone === "success" ? "text-hl-mint" : toast.tone === "error" ? "text-hl-peach" : "text-hl-sky")} strokeWidth={2.5} />
            <span className="min-w-0">{toast.message}</span>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}

/** const toast = useToast(); toast("Link copied"); */
export function useToast() {
  return useContext(ToastContext);
}
