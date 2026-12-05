"use client";

import { useCallback, useEffect, useId, useRef } from "react";

/*
 * Full-screen windows (video, "Why this worked"): Escape and the phone/browser Back button close the window instead
 * of leaving the page, and the page behind does not scroll while it is open. Windows can stack (Why this worked
 * opens on top of the video): only the top one reacts.
 *
 * Returns `close`: use it for the window's own close buttons, so the extra Back entry is removed too.
 */
const stack: string[] = [];
// Our own history.back() (after a close button) must not close the window underneath
let ignoreNextPop = false;

export function useDismiss(open: boolean, onClose: () => void) {
  const id = useId();
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const closedByUser = useRef(false);

  useEffect(() => {
    if (!open) return;
    stack.push(id);
    closedByUser.current = false;
    let popped = false;

    // Back button: one history entry per open window (same address, nothing visible changes)
    window.history.pushState(window.history.state, "", window.location.href);
    const onPop = () => {
      if (ignoreNextPop) {
        ignoreNextPop = false;
        return;
      }
      if (stack[stack.length - 1] !== id) return;
      popped = true;
      onCloseRef.current();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && stack[stack.length - 1] === id) {
        e.preventDefault();
        closedByUser.current = true;
        onCloseRef.current();
      }
    };
    window.addEventListener("popstate", onPop);
    document.addEventListener("keydown", onKey);

    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.overflow, body: body.style.overflow };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    return () => {
      window.removeEventListener("popstate", onPop);
      document.removeEventListener("keydown", onKey);
      html.style.overflow = prev.html;
      body.style.overflow = prev.body;
      const i = stack.lastIndexOf(id);
      if (i >= 0) stack.splice(i, 1);
      // Closed with a button or Escape: drop the extra history entry. Not when the user went Back (already gone)
      // or followed a link (the page changes anyway).
      if (closedByUser.current && !popped) {
        ignoreNextPop = true;
        window.history.back();
      }
    };
  }, [open, id]);

  return useCallback(() => {
    closedByUser.current = true;
    onCloseRef.current();
  }, []);
}
