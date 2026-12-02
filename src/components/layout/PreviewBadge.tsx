"use client";

import { useEffect, useState } from "react";
import { isPreviewHost } from "@/lib/preview";

/** True only on a test build (tunnel link or local). Decided in the browser, so the live site never shows it. */
export function useIsPreview(): boolean {
  const [preview, setPreview] = useState(false);
  useEffect(() => setPreview(isPreviewHost(window.location.host)), []);
  return preview;
}

/** "Test version" label next to the logo, with the code version, so testers always know which site they are on. */
export function PreviewBadge() {
  const preview = useIsPreview();
  if (!preview) return null;
  const build = process.env.NEXT_PUBLIC_BUILD_ID || "";
  return (
    <span
      className="ml-2 inline-flex shrink-0 items-center whitespace-nowrap rounded-full border-2 border-ink bg-hl-yellow px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-ink"
      title={build ? `Test version, code ${build}. Not the live site.` : "Test version. Not the live site."}
    >
      Test{build && <span className="hidden sm:inline">{` · ${build}`}</span>}
    </span>
  );
}

/** On test builds only: Google sign-in and email links return to the live site, so use email and password here. */
export function PreviewSignInNote() {
  const preview = useIsPreview();
  if (!preview) return null;
  return (
    <p role="note" className="rounded-xl border-2 border-ink bg-hl-yellow px-3 py-2 text-xs text-ink">
      <strong>Test version:</strong> sign in with your <strong>email and password</strong>. Google sign-in and email links take you to the live
      site, which does not have the new features yet.
    </p>
  );
}
