"use client";

import { useState } from "react";
import { LogoBadge } from "@/components/brand/Logo";

export function initialsOf(name: string | null | undefined): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  const letters = (parts[0]?.[0] || "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] || "");
  return letters.toUpperCase() || "ME";
}

/** The sender's profile photo, or their initials when there is none (or it fails to load). */
export function UserAvatar({ name, avatarUrl, size = 32 }: { name: string | null; avatarUrl: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const style = { width: size, height: size };
  if (avatarUrl && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={avatarUrl}
        alt=""
        width={size}
        height={size}
        style={style}
        onError={() => setBroken(true)}
        className="shrink-0 rounded-full border-2 border-ink bg-paper-deep object-cover"
        referrerPolicy="no-referrer"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      style={style}
      className="flex shrink-0 items-center justify-center rounded-full border-2 border-ink bg-paper-deep text-[11px] font-extrabold text-ink"
    >
      {initialsOf(name)}
    </span>
  );
}

/** CreatorLab logo next to every AI reply. */
export function AssistantAvatar({ size = 32 }: { size?: number }) {
  return <LogoBadge size={size} className="shrink-0" />;
}
