"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, MessageSquare, MoreHorizontal, Pencil, Plus, Trash2, X } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import type { Lang } from "@/lib/i18n/config";
import { translate } from "@/lib/i18n/translate";

export interface ChatSummary {
  id: string;
  title: string;
  updated_at: string;
  status: "active" | "complete";
  usage?: { state: "ok" | "warn" | "full" };
}

interface Props {
  nicheName: string;
  chats: ChatSummary[];
  activeId: string | null;
  loading: boolean;
  /** Phones: the sidebar is a drawer; this says whether it is open. */
  open: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onOpenChat: (id: string) => void;
  onRename: (id: string, title: string) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onSwitchNiche: () => void;
}

function when(iso: string, lang: Lang): string {
  const d = new Date(iso);
  const days = Math.floor((Date.now() - d.getTime()) / 86_400_000);
  if (days <= 0) return translate(lang, "Today");
  if (days === 1) return translate(lang, "Yesterday");
  if (days < 7) return translate(lang, "{n} days ago", { n: days });
  return d.toLocaleDateString(lang === "fr" ? "fr-FR" : undefined, { day: "numeric", month: "short" });
}

/**
 * Creator Engine sidebar (like Claude / ChatGPT): current niche at the top, "New chat" right under it,
 * then this niche's past chats (auto-titled, renamable, deletable). On phones it slides in as a drawer.
 */
export function ChatSidebar(props: Props) {
  const { t, tx, lang } = useLanguage();
  const { nicheName, chats, activeId, loading, open, onClose, onNewChat, onOpenChat, onRename, onDelete, onSwitchNiche } = props;
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const saveRename = async (id: string) => {
    const t = draft.trim();
    if (!t) return setEditing(null);
    setBusy(true);
    if (await onRename(id, t)) setEditing(null);
    setBusy(false);
  };

  const panel = (
    <div className="flex h-full min-h-0 flex-col">
      {/* 1. Choose Niche (FR-29): the current niche at the top, tap to switch */}
      <div className="border-b border-line p-3">
        <div className="mb-1 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wide text-pencil">{t("Your niche")}</span>
          <button ref={closeRef} type="button" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-lg text-ink hover:bg-paper-deep lg:hidden" aria-label={t("Close chats")}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <button
          type="button"
          onClick={onSwitchNiche}
          className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-xl border-2 border-ink bg-white px-3 text-left text-sm font-extrabold text-ink hover:bg-paper-deep"
          aria-label={t("Current niche: {niche}. Switch niche", { niche: tx(nicheName) })}
        >
          <span className="truncate">{nicheName}</span>
          <span className="flex shrink-0 items-center gap-1 text-xs font-semibold text-pencil">
            {t("Switch")} <ChevronDown className="h-4 w-4" />
          </span>
        </button>
        <button type="button" onClick={onNewChat} className="sk-btn-ink mt-2 flex min-h-[44px] w-full items-center justify-center gap-2 text-sm">
          <Plus className="h-4 w-4" /> {t("New chat")}
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2" aria-label={`Chats in ${nicheName}`}>
        <p className="px-2 pb-1 pt-1 text-[11px] font-bold uppercase tracking-wide text-pencil">{t("Chats")}</p>
        {loading ? (
          <div className="space-y-2 p-2" aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-9 rounded-lg bg-paper-deep" />
            ))}
          </div>
        ) : chats.length === 0 ? (
          <p className="px-2 py-3 text-sm text-pencil">{t("No chats in {niche} yet. Start one with New chat.", { niche: tx(nicheName) })}</p>
        ) : (
          <ul className="space-y-0.5">
            {chats.map((c) => {
              const active = c.id === activeId;
              return (
                <li key={c.id} className="relative">
                  {editing === c.id ? (
                    <form
                      className="flex items-center gap-1 px-1 py-1"
                      onSubmit={(e) => {
                        e.preventDefault();
                        saveRename(c.id);
                      }}
                    >
                      <input
                        autoFocus
                        value={draft}
                        maxLength={120}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                        className="sk-input min-h-[40px] flex-1 py-1 text-sm"
                        aria-label={t("Chat name")}
                        autoCapitalize="sentences"
                        spellCheck
                      />
                      <button type="submit" disabled={busy} className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink text-white" aria-label={t("Save name")}>
                        <Check className="h-4 w-4" />
                      </button>
                    </form>
                  ) : confirmDelete === c.id ? (
                    <div className="rounded-lg border-2 border-ink bg-white p-2 text-sm">
                      <p className="font-semibold text-ink">{t("Delete this chat?")}</p>
                      <p className="mt-0.5 text-xs text-pencil">{t("Its messages are removed for good. Scripts stay in your script history.")}</p>
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={async () => {
                            setBusy(true);
                            await onDelete(c.id);
                            setBusy(false);
                            setConfirmDelete(null);
                          }}
                          className="min-h-[40px] flex-1 rounded-lg bg-red-700 px-3 text-xs font-bold text-white"
                        >
                          {t("Delete")}
                        </button>
                        <button type="button" onClick={() => setConfirmDelete(null)} className="sk-btn min-h-[40px] flex-1 px-3 text-xs">
                          {t("Cancel")}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className={`group flex items-center rounded-lg ${active ? "bg-ink text-white" : "text-ink hover:bg-paper-deep"}`}>
                      <button
                        type="button"
                        onClick={() => onOpenChat(c.id)}
                        className="flex min-h-[44px] min-w-0 flex-1 items-center gap-2 px-2 text-left"
                        aria-current={active ? "page" : undefined}
                      >
                        <MessageSquare className="h-4 w-4 shrink-0 opacity-70" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{c.title}</span>
                          <span className={`block text-[11px] ${active ? "text-white/70" : "text-pencil"}`}>
                            {when(c.updated_at, lang)}
                            {c.status === "complete" ? " · complete" : ""}
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMenuFor(menuFor === c.id ? null : c.id)}
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${active ? "hover:bg-white/10" : "hover:bg-white"}`}
                        aria-label={t("Options for {name}", { name: c.title })}
                        aria-expanded={menuFor === c.id}
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                  {menuFor === c.id && editing !== c.id && confirmDelete !== c.id && (
                    <div className="sk-card-flat absolute right-1 top-11 z-10 w-40 border-2 border-ink bg-white p-1 text-sm" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setDraft(c.title);
                          setEditing(c.id);
                          setMenuFor(null);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-2 text-ink hover:bg-paper-deep"
                      >
                        <Pencil className="h-4 w-4" /> {t("Rename")}
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setConfirmDelete(c.id);
                          setMenuFor(null);
                        }}
                        className="flex min-h-[40px] w-full items-center gap-2 rounded-md px-2 text-red-700 hover:bg-paper-deep"
                      >
                        <Trash2 className="h-4 w-4" /> {t("Delete")}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop: fixed column */}
      <aside className="hidden w-72 shrink-0 overflow-hidden rounded-2xl border-2 border-ink bg-white lg:flex lg:flex-col">{panel}</aside>
      {/* Phones and tablets: slide-in drawer */}
      <div className={`fixed inset-0 z-50 lg:hidden ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
        <div className={`absolute inset-0 bg-ink/40 transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
        <aside
          role="dialog"
          aria-modal="true"
          aria-label={t("Your chats")}
          className={`absolute inset-y-0 left-0 flex w-[86%] max-w-xs flex-col border-r-2 border-ink bg-white transition-transform duration-200 ${open ? "translate-x-0" : "-translate-x-full"}`}
        >
          {open && panel}
        </aside>
      </div>
    </>
  );
}
