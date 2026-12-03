"use client";

import { useEffect, useState } from "react";
import { DEFAULT_FAQS, localize, showsOn, type Faq } from "@/lib/faq/shared";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export interface ShownFaq {
  id: string;
  slug: string;
  question: string;
  answer: string;
}

/**
 * The published FAQ for one page, in the visitor's language. Renders the built-in starting answers at once, then
 * the answers the team published (admin portal > FAQ). checkedAt = the most recent "last checked" date.
 */
export function useFaqs(page: "landing" | "help") {
  const { lang } = useLanguage();
  const [faqs, setFaqs] = useState<Faq[]>(() => DEFAULT_FAQS.filter((f) => showsOn(f, page)));
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/faqs?page=${page}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (cancelled || !j || !Array.isArray(j.faqs)) return;
        setFaqs(j.faqs);
        setCheckedAt(j.checkedAt || null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [page]);

  const shown: ShownFaq[] = faqs.map((f) => ({ id: f.id, slug: f.slug, ...localize(f, lang) }));
  return { faqs: shown, checkedAt, lang };
}
