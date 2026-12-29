"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Share2 } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { track } from "@/lib/activity/track";
import { videoShareUrl } from "@/lib/comments/shared";
import { cn } from "@/lib/utils";

interface ShareVideoButtonProps {
  videoId: string;
  nicheId: string;
  title: string;
  creatorName: string;
  /** "icon": square icon button on cards; "full": button with the word Share. */
  variant?: "icon" | "full";
  className?: string;
}

/**
 * Share one curated video. The link opens that exact video on CreatorLab (with its comments and "Why this worked"),
 * never YouTube or TikTok, so the person who receives it lands inside the niche, not in a random feed.
 * Phones: the phone's own share menu (WhatsApp, Telegram, SMS...). Computers or a cancelled menu: the link is
 * copied and the button says "Link copied" for a moment.
 */
export function ShareVideoButton({ videoId, nicheId, title, creatorName, variant = "full", className = "" }: ShareVideoButtonProps) {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Old browsers: a hidden text box + copy command
      const box = document.createElement("textarea");
      box.value = url;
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
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2200);
  };

  const share = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = videoShareUrl(window.location.origin, nicheId, videoId);
    const text = t("{creator} on CreatorLab: watch it and see why it worked.", { creator: creatorName });
    const canNativeShare = typeof navigator.share === "function" && window.matchMedia("(pointer: coarse)").matches;
    if (canNativeShare) {
      try {
        await navigator.share({ title, text, url });
        track("video_shared", { nicheId, target: title, metadata: { via: "share_menu" } });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return; // the person closed the menu
      }
    }
    await copy(url);
    track("video_shared", { nicheId, target: title, metadata: { via: "copy_link" } });
  };

  const label = copied ? t("Link copied") : t("Share");
  return (
    <>
      <button
        type="button"
        onClick={share}
        aria-label={variant === "icon" ? t("Share this video") : undefined}
        title={t("Share this video")}
        className={
          variant === "icon"
            ? cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border-2 border-ink bg-white text-ink transition-colors hover:bg-paper", className)
            : cn("inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border-2 border-ink bg-white px-4 text-xs font-bold text-ink transition-colors hover:bg-paper", className)
        }
      >
        {copied ? <Check className="h-3.5 w-3.5 text-score" strokeWidth={3} /> : <Share2 className="h-3.5 w-3.5" />}
        {variant === "full" && <span>{label}</span>}
      </button>
      <span role="status" aria-live="polite" className="sr-only">
        {copied ? t("Link copied") : ""}
      </span>
    </>
  );
}
