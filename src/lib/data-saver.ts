"use client";

import { useEffect, useState } from "react";

/**
 * Data Saver (redesign Phase 4): for slow or expensive mobile data. On when the phone's own "save data" setting is
 * on, or when the user switches it on in CreatorLab's settings (saved on this device).
 * Effects: smaller, lighter thumbnails; nothing plays by itself (Watch mode and the video window wait for a tap);
 * the feed loads its next page later.
 */
export const DATA_SAVER_KEY = "creatorlab:data-saver";
const EVENT = "creatorlab:data-saver";

export function readDataSaverChoice(): boolean {
  try {
    return localStorage.getItem(DATA_SAVER_KEY) === "1";
  } catch {
    return false;
  }
}

export function setDataSaverChoice(on: boolean) {
  try {
    if (on) localStorage.setItem(DATA_SAVER_KEY, "1");
    else localStorage.removeItem(DATA_SAVER_KEY);
  } catch {}
  window.dispatchEvent(new CustomEvent(EVENT));
}

/** True when Data Saver is on (phone setting or CreatorLab switch); follows changes live. */
export function useDataSaver(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const conn = (navigator as any).connection;
    const read = () => setOn(Boolean(conn?.saveData) || readDataSaverChoice());
    read();
    conn?.addEventListener?.("change", read);
    window.addEventListener(EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      conn?.removeEventListener?.("change", read);
      window.removeEventListener(EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, []);
  return on;
}
