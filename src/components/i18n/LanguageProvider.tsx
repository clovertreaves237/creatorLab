"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, type Lang } from "@/lib/i18n/config";
import { plural as pluralize, translate, translateText, type Vars } from "@/lib/i18n/translate";

interface LanguageContextValue {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: (text: string, vars?: Vars) => string;
  plural: (count: number, one: string, many: string, vars?: Vars) => string;
  /** Text from the database (notifications, niche names): translated when known, else shown as written */
  tx: (text: string | null | undefined) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

/**
 * Holds the site language for every client component. The first value comes from the server (cookie or browser
 * language), so the first paint is already in the right language. Switching saves the cookie for a year and
 * refreshes server-rendered parts (legal pages, page titles).
 */
export function LanguageProvider({ initialLang, children }: { initialLang: Lang; children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);
  const router = useRouter();

  const setLang = useCallback(
    (next: Lang) => {
      setLangState(next);
      document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=${60 * 60 * 24 * 365}; samesite=lax`;
      try {
        localStorage.setItem(LANG_COOKIE, next);
      } catch {}
      document.documentElement.lang = next;
      window.dispatchEvent(new CustomEvent("creatorlab:language", { detail: next }));
      router.refresh();
    },
    [router]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      t: (text, vars) => translate(lang, text, vars),
      plural: (count, one, many, vars) => pluralize(lang, count, one, many, vars),
      tx: (text) => translateText(lang, text),
    }),
    [lang, setLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

/** const { t, lang, setLang } = useLanguage(); t("Sign in") */
export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (ctx) return ctx;
  // Outside the provider (should not happen): English, no switching
  return {
    lang: "en",
    setLang: () => {},
    t: (text, vars) => translate("en", text, vars),
    plural: (count, one, many, vars) => pluralize("en", count, one, many, vars),
    tx: (text) => text || "",
  };
}

/** Shorthand when only the translator is needed. */
export function useT() {
  return useLanguage().t;
}
