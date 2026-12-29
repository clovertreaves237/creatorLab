"use client";

import { sharedGetJson } from "@/lib/http/shared-get";
import { useCallback, useEffect, useRef, useState } from "react";
import { HeaderSheet, useHeaderPanel } from "@/components/layout/HeaderSheet";
import { Settings2, Check } from "lucide-react";
import { THEMES, THEME_STORAGE_KEY, DEFAULT_THEME, isThemeId, type ThemeId } from "@/lib/theme/themes";
import { ACCENTS, ACCENT_STORAGE_KEY, applyAccent, isHexColor, readableAccent } from "@/lib/theme/accent";
import { useT } from "@/components/i18n/LanguageProvider";
import { readDataSaverChoice, setDataSaverChoice, useDataSaver } from "@/lib/data-saver";

/** Applies a theme to the whole site. The new theme spreads out in a circle from (x, y) when the browser supports it. */
function applyTheme(id: ThemeId, origin?: { x: number; y: number }) {
  const root = document.documentElement;
  if (root.getAttribute("data-theme") === id) return;
  if (origin) {
    root.style.setProperty("--vt-x", `${origin.x}px`);
    root.style.setProperty("--vt-y", `${origin.y}px`);
  }
  const set = () => root.setAttribute("data-theme", id);
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown };
  if (doc.startViewTransition && !reduce) doc.startViewTransition(set);
  else set();
}

/**
 * Navbar settings: choose one of the three site themes, and a personal accent colour (palette or custom).
 * Saved on this device and, when signed in, on the account.
 */
export function ThemeSettings({ signedIn }: { signedIn: boolean }) {
  const { id: panelId, open, setOpen, toggle } = useHeaderPanel();
  const close = useCallback(() => setOpen(false), [setOpen]);
  const t = useT();
  // Personal accent colour: null = the theme's own colour
  const [accent, setAccentState] = useState<string | null>(null);
  const [accentNote, setAccentNote] = useState<string | null>(null);
  const accentTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [current, setCurrent] = useState<ThemeId>(DEFAULT_THEME);
  const [saved, setSaved] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);

  // Current theme from the page; a signed-in user on a new device gets the theme saved on their account
  useEffect(() => {
    const attr = document.documentElement.getAttribute("data-theme");
    if (isThemeId(attr)) setCurrent(attr);
    let localAccent: string | null = null;
    try {
      localAccent = localStorage.getItem(ACCENT_STORAGE_KEY);
    } catch {}
    if (isHexColor(localAccent)) setAccentState(localAccent);
    let local: string | null = null;
    try {
      local = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {}
    if ((!local || !localAccent) && signedIn) {
      sharedGetJson("/api/preferences")
        .then((r) => (r.ok ? r.json : null))
        .then((json) => {
          if (json && !localAccent && isHexColor(json.accent)) {
            applyAccent(json.accent);
            setAccentState(json.accent);
            try {
              localStorage.setItem(ACCENT_STORAGE_KEY, json.accent);
            } catch {}
          }
          if (json && !local && isThemeId(json.theme)) {
            applyTheme(json.theme);
            setCurrent(json.theme);
            try {
              localStorage.setItem(THEME_STORAGE_KEY, json.theme);
            } catch {}
          }
        })
        .catch(() => {});
    }
  }, [signedIn]);

  const choose = (id: ThemeId) => {
    const r = button.current?.getBoundingClientRect();
    applyTheme(id, r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : undefined);
    setCurrent(id);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, id);
    } catch {}
    setSaved(signedIn ? "Saved on this device and your account." : "Saved on this device.");
    if (signedIn) {
      fetch("/api/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: id }),
      }).catch(() => {});
    }
  };

  const chooseAccent = (hex: string | null, custom = false) => {
    let value = hex;
    setAccentNote(null);
    if (value && custom) {
      const r = readableAccent(value);
      value = r.hex;
      if (r.adjusted) setAccentNote("Made a little darker so text stays easy to read.");
    }
    applyAccent(value);
    setAccentState(value);
    try {
      if (value) localStorage.setItem(ACCENT_STORAGE_KEY, value);
      else localStorage.removeItem(ACCENT_STORAGE_KEY);
    } catch {}
    setSaved(signedIn ? "Saved on this device and your account." : "Saved on this device.");
    if (signedIn) {
      // The colour picker fires while dragging: save to the account once the user stops
      if (accentTimer.current) clearTimeout(accentTimer.current);
      accentTimer.current = setTimeout(() => {
        fetch("/api/preferences", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ accent: value }) }).catch(() => {});
      }, 600);
    }
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        data-header-panel-trigger
        onClick={toggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-label={t("Settings: site theme")}
        title={t("Settings")}
        className="flex h-9 w-9 items-center justify-center rounded-full text-pencil transition-colors hover:bg-ink/[0.06] hover:text-ink"
      >
        <Settings2 className="h-[18px] w-[18px]" />
      </button>

      <HeaderSheet id={panelId} open={open} onClose={close} anchorRef={button} title={t("Site theme and colours")} closeLabel={t("Close colour palette")}>
        <div className="p-4">
          <p className="text-sm font-bold text-ink">{t("Site theme")}</p>
          <p className="mb-3 text-xs text-pencil">{t("Changes the look of the whole site. Everything else stays where it is.")}</p>
          <div className="space-y-2" role="radiogroup" aria-label={t("Choose a theme")}>
            {THEMES.map((th) => {
              const active = current === th.id;
              return (
                <button
                  key={th.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => choose(th.id)}
                  className={`flex w-full items-center gap-3 rounded-lg border-2 p-2.5 text-left transition-colors ${
                    active ? "border-ink" : "border-line hover:border-pencil-light"
                  }`}
                >
                  {/* Live preview rendered inside that theme's own palette */}
                  <span data-theme={th.id} className="flex h-12 w-16 shrink-0 flex-col justify-between overflow-hidden rounded-md border border-line bg-paper p-1.5" aria-hidden>
                    <span className="h-1.5 w-9 rounded-sm bg-ink" />
                    <span className="flex items-center gap-1">
                      <span className="h-3 w-6 rounded-sm bg-accent" />
                      <span className="h-3 w-4 rounded-sm bg-hl-yellow" />
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold text-ink">{th.name}</span>
                    <span className="block text-[11px] leading-snug text-pencil">{t(th.description)}</span>
                  </span>
                  <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-ink ${active ? "bg-ink text-white" : ""}`}>
                    {active && <Check className="h-3 w-3" />}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Personal accent colour: links, buttons in focus, active tabs, "Lab" in the logo */}
          <p className="mt-4 text-sm font-bold text-ink">{t("Accent colour")}</p>
          <p className="mb-2 text-xs text-pencil">{t("Pick the colour you like. Every choice stays easy to read.")}</p>
          <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label={t("Choose an accent colour")}>
            <button
              type="button"
              role="radio"
              aria-checked={accent === null}
              onClick={() => chooseAccent(null)}
              title={t("The theme's own colour")}
              aria-label={t("The theme's own colour")}
              className={`flex h-11 w-full items-center justify-center rounded-lg border-2 text-[10px] font-bold leading-tight text-ink ${accent === null ? "border-ink" : "border-line hover:border-pencil-light"}`}
            >
              {t("Theme")}
            </button>
            {ACCENTS.map((a) => {
              const active = accent === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => chooseAccent(a.id)}
                  title={t(a.name)}
                  aria-label={t(a.name)}
                  className={`flex h-11 w-full items-center justify-center rounded-lg border-2 ${active ? "border-ink" : "border-transparent hover:border-pencil-light"}`}
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ backgroundColor: a.id }} aria-hidden="true">
                    {active && <Check className="h-4 w-4" />}
                  </span>
                </button>
              );
            })}
            <label
              title={t("Choose any colour")}
              className={`relative flex h-11 w-full cursor-pointer items-center justify-center rounded-lg border-2 ${
                accent && !ACCENTS.some((a) => a.id === accent) ? "border-ink" : "border-dashed border-line hover:border-pencil-light"
              }`}
            >
              <span className="sr-only">{t("Choose any colour")}</span>
              <span
                className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-[10px] font-bold text-ink"
                style={accent && !ACCENTS.some((a) => a.id === accent) ? { backgroundColor: accent, color: "#fff" } : undefined}
                aria-hidden="true"
              >
                {accent && !ACCENTS.some((a) => a.id === accent) ? <Check className="h-4 w-4" /> : "+"}
              </span>
              <input
                type="color"
                value={accent || "#2563eb"}
                onChange={(e) => chooseAccent(e.target.value, true)}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </label>
          </div>
          {accentNote && <p className="mt-2 text-[11px] text-ink">{t(accentNote)}</p>}
          {saved && <p className="mt-3 text-[11px] text-pencil">{t(saved)}</p>}
        </div>
        <DataSaverSwitch />
      </HeaderSheet>
    </>
  );
}

/** Data Saver switch (redesign Phase 4): saved on this device; the phone's own "save data" setting also turns it on. */
function DataSaverSwitch() {
  const t = useT();
  const on = useDataSaver();
  const [choice, setChoice] = useState(false);
  useEffect(() => setChoice(readDataSaverChoice()), []);
  return (
    <div className="border-t border-line p-4">
      <label className="flex min-h-[44px] cursor-pointer items-start justify-between gap-3">
        <span>
          <span className="block text-sm font-bold text-ink">{t("Data saver")}</span>
          <span className="block text-xs text-pencil">{t("Smaller pictures and nothing plays by itself. For slow or expensive mobile data.")}</span>
          {on && !choice && <span className="mt-1 block text-xs font-semibold text-ink">{t("On because your phone's data saver is on.")}</span>}
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={choice}
          onChange={(e) => {
            setChoice(e.target.checked);
            setDataSaverChoice(e.target.checked);
          }}
          className="mt-1 h-5 w-5 shrink-0"
        />
      </label>
    </div>
  );
}
