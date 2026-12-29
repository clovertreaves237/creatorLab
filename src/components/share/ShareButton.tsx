"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Link2, MoreHorizontal, Share2 } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { useToast } from "@/components/ds";
import { track } from "@/lib/activity/track";
import { videoShareUrl, whatsappShareUrl } from "@/lib/comments/shared";
import { cn } from "@/lib/utils";

interface ShareVideoButtonProps {
  videoId: string;
  nicheId: string;
  title: string;
  creatorName: string;
  /** "icon": square icon button on cards; "full": button with the word Share. */
  variant?: "icon" | "full";
  className?: string;
  /** Where the small share menu opens: "up" (cards, default) or "down" (top bars). */
  menu?: "up" | "down";
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return;
  } catch {}
  // Older browsers: a hidden text box + the copy command
  const box = document.createElement("textarea");
  box.value = text;
  box.setAttribute("readonly", "");
  box.style.position = "fixed";
  box.style.opacity = "0";
  document.body.appendChild(box);
  box.select();
  try {
    document.execCommand("copy");
  } catch {}
  box.remove();
}

/** WhatsApp's own mark, drawn simply in the current colour (no brand colours on our buttons). */
function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 20.5l1.3-4.3A8.5 8.5 0 1 1 8 19.3z" />
      <path d="M9 9.5c.3 1.6 1.8 3.7 4.2 4.6l1.2-1.2 1.8.9c-.2 1-1 1.7-2 1.7-3.2 0-6.7-3.4-6.7-6.6 0-1 .7-1.8 1.7-2l.9 1.8z" />
    </svg>
  );
}

/**
 * Share one curated video (redesign Phase 3). The link (/niches/<niche>/v/<id>) opens that exact video on CreatorLab,
 * also for people who are not signed in, with a proper preview (title, picture) in WhatsApp and other apps.
 * Phones: the phone's own share menu. Elsewhere (or if that menu is unavailable): a small menu with WhatsApp,
 * Copy link and, where the browser has one, More options. Every copy says "Link copied".
 */
export function ShareVideoButton({ videoId, nicheId, title, creatorName, variant = "full", className = "", menu = "up" }: ShareVideoButtonProps) {
  const { t } = useLanguage();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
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

  const url = () => videoShareUrl(window.location.origin, nicheId, videoId);
  const text = () => t("{creator} on CreatorLab: watch it and see why it worked.", { creator: creatorName });
  const canNative = () => typeof navigator !== "undefined" && typeof navigator.share === "function";

  const nativeShare = async () => {
    try {
      await navigator.share({ title, text: text(), url: url() });
      track("video_shared", { nicheId, target: title, metadata: { via: "share_menu" } });
      return true;
    } catch (err: any) {
      return err?.name === "AbortError"; // the person closed the menu: nothing else to do
    }
  };

  const copy = async () => {
    await copyText(url());
    setOpen(false);
    setCopied(true);
    toast(t("Link copied"));
    track("video_shared", { nicheId, target: title, metadata: { via: "copy_link" } });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  };

  const onClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    // Phones: straight to the phone's share menu (WhatsApp, Telegram, SMS...)
    if (canNative() && window.matchMedia("(pointer: coarse)").matches && (await nativeShare())) return;
    setOpen((o) => !o);
  };

  return (
    <div ref={box} className="relative inline-flex" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={onClick}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={variant === "icon" ? t("Share this video") : undefined}
        title={t("Share this video")}
        className={
          variant === "icon"
            ? cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink transition-colors hover:bg-paper", className)
            : cn("inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-ink bg-white px-4 text-xs font-bold text-ink transition-colors hover:bg-paper", className)
        }
      >
        {copied ? <Check className="h-4 w-4 text-score" strokeWidth={3} /> : <Share2 className="h-4 w-4" />}
        {variant === "full" && <span>{copied ? t("Link copied") : t("Share")}</span>}
      </button>
      {open && (
        <div role="menu" className={cn("sk-pop-in absolute right-0 z-40 w-56", menu === "up" ? "bottom-full mb-2" : "top-full mt-2")} >
          <div className="overflow-hidden rounded-control border border-line bg-white py-1 text-ink shadow-e2">
          <a
            role="menuitem"
            href={whatsappShareUrl(text(), url())}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              setOpen(false);
              track("video_shared", { nicheId, target: title, metadata: { via: "whatsapp" } });
            }}
            className="flex h-11 items-center gap-2.5 px-4 text-small font-semibold hover:bg-paper-deep"
          >
            <WhatsAppIcon className="h-4 w-4" /> {t("Share on WhatsApp")}
          </a>
          <button type="button" role="menuitem" onClick={copy} className="flex h-11 w-full items-center gap-2.5 px-4 text-left text-small font-semibold hover:bg-paper-deep">
            <Link2 className="h-4 w-4" /> {t("Copy link")}
          </button>
          {canNative() && (
            <button
              type="button"
              role="menuitem"
              onClick={async () => {
                setOpen(false);
                await nativeShare();
              }}
              className="flex h-11 w-full items-center gap-2.5 px-4 text-left text-small font-semibold hover:bg-paper-deep"
            >
              <MoreHorizontal className="h-4 w-4" /> {t("More options")}
            </button>
          )}
          </div>
        </div>
      )}
    </div>
  );
}
