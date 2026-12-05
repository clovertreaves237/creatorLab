"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertTriangle, ArrowUp, Check, ExternalLink, Loader2, Menu, Paperclip, Plus, Radio, RotateCcw, Search, Square, Trash2, X } from "lucide-react";
import { ALLOWED_NICHES, getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { useMyNiches } from "@/lib/personalization/useMyNiches";
import { track } from "@/lib/activity/track";
import { MobiusLoader } from "@/components/ui/MobiusLoader";
import { ThumbImage } from "@/components/creators/ThumbImage";
import { ChatSidebar, type ChatSummary } from "@/components/engine/ChatSidebar";
import { NicheSwitchModal } from "@/components/engine/NicheSwitchModal";
import { ChatCompleteModal, ChatLimitWarning } from "@/components/engine/ChatLimit";
import { DurationPicker } from "@/components/engine/DurationPicker";
import { ScriptMessage, type ScriptMeta } from "@/components/engine/ScriptMessage";
import { ChatText, ScriptText } from "@/components/engine/ScriptText";
import { AssistantAvatar, UserAvatar } from "@/components/engine/MessageAvatar";
import { useEngineBilling } from "@/components/engine/useEngineBilling";
import { DURATION, formatDuration } from "@/lib/chat/config";
import { GENERIC_STARTERS, STARTERS, matchSuggestions, readActiveNiche, readNdjson, writeActiveNiche } from "@/lib/chat/client";
import { useLanguage } from "@/components/i18n/LanguageProvider";

/**
 * Creator Engine (Phase 2): a chat per niche. Every message is answered with the earlier messages in that chat,
 * the chosen niche and the user's profile. CreatorLab decides per message whether to write a script, answer
 * conversationally, or ask one clarifying question. Produced only from rules & user input (FR-37).
 */
const MAX_NOTES_CHARS = 5000; // FR-28: message + attached notes

interface ContextAttachment {
  id: string;
  title: string;
  content: string;
}

interface UiMessage {
  id: string;
  role: "user" | "assistant";
  kind: string; // user: message | assistant: script, chat, clarify, error, pending
  content: string;
  meta?: Record<string, any> | null;
  created_at?: string;
}

interface ChatState extends ChatSummary {
  niche_id: string;
  seed_summary: string | null;
  parent_chat_id: string | null;
  message_count: number;
  usage: { messages: number; tokens: number; state: "ok" | "warn" | "full" };
}

const lastChatKey = (niche: string) => `creatorlab:lastChat:${niche}`;
const isTouch = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: coarse)").matches;

function ScriptGeneratorContent() {
  const { t, tx, plural, lang } = useLanguage();
  const searchParams = useSearchParams();
  const myNiches = useMyNiches();
  const billingUi = useEngineBilling(searchParams);

  // ---------------- Who is writing (name + photo for message identity) ----------------
  const [me, setMe] = useState<{ name: string | null; avatarUrl: string | null; isAdmin: boolean }>({ name: null, avatarUrl: null, isAdmin: false });
  useEffect(() => {
    const load = () =>
      fetch("/api/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => j && setMe({ name: j.displayName || null, avatarUrl: j.avatarUrl || null, isAdmin: Boolean(j.isAdmin) }))
        .catch(() => {});
    load();
    window.addEventListener("creatorlab:profile-updated", load);
    return () => window.removeEventListener("creatorlab:profile-updated", load);
  }, []);

  // ---------------- Niche: URL (pen icon / links) > remembered choice > first saved niche. No default niche. ----------------
  const [nicheId, setNicheId] = useState<string | null>(null);
  useEffect(() => {
    if (nicheId || myNiches.loading) return;
    const fromUrl = searchParams.get("niche");
    const remembered = readActiveNiche();
    const pick =
      (fromUrl && isLiveNiche(fromUrl) ? fromUrl : null) ||
      (remembered && myNiches.has(remembered) ? remembered : null) ||
      myNiches.niches[0]?.id ||
      null;
    setNicheId(pick);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myNiches.loading]);
  const niche = (nicheId && getNicheById(nicheId)) || null;

  // ---------------- Chats in this niche ----------------
  const [chats, setChats] = useState<ChatState[]>([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [storageMissing, setStorageMissing] = useState<string | null>(null);
  const [activeChat, setActiveChat] = useState<ChatState | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const setUrlChat = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("chat", id);
    else url.searchParams.delete("chat");
    if (nicheId) url.searchParams.set("niche", nicheId);
    window.history.replaceState(null, "", url.pathname + url.search);
  };

  const openChat = useCallback(async (id: string) => {
    setDrawerOpen(false);
    setLoadingChat(true);
    setError(null);
    try {
      const res = await fetch(`/api/chats/${id}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not open this chat.");
      setActiveChat(json.chat);
      setMessages(json.messages || []);
      try {
        localStorage.setItem(lastChatKey(json.chat.niche_id), id);
      } catch {}
      setUrlChat(id);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoadingChat(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nicheId]);

  const startNewChat = () => {
    setActiveChat(null);
    setMessages([]);
    setError(null);
    setDrawerOpen(false);
    setUrlChat(null);
    try {
      if (nicheId) localStorage.removeItem(lastChatKey(nicheId));
    } catch {}
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  // Load this niche's chats; reopen the chat in the URL or the last one used in this niche
  useEffect(() => {
    if (!nicheId) return;
    let cancelled = false;
    setChatsLoading(true);
    fetch(`/api/chats?niche=${encodeURIComponent(nicheId)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (cancelled) return;
        if (res.status === 503 && json.code === "CHAT_STORAGE_MISSING") {
          setStorageMissing(json.error);
          setChats([]);
          return;
        }
        setStorageMissing(null);
        const list: ChatState[] = json.chats || [];
        setChats(list);
        const urlChat = searchParams.get("chat");
        let last: string | null = null;
        try {
          last = localStorage.getItem(lastChatKey(nicheId));
        } catch {}
        const target = (urlChat && list.find((c) => c.id === urlChat)?.id) || (last && list.find((c) => c.id === last)?.id) || null;
        if (target) openChat(target);
        else {
          setActiveChat(null);
          setMessages([]);
        }
      })
      .catch(() => !cancelled && setChats([]))
      .finally(() => !cancelled && setChatsLoading(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nicheId]);

  const renameChat = async (id: string, title: string) => {
    const res = await fetch(`/api/chats/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return false;
    setChats((list) => list.map((c) => (c.id === id ? { ...c, ...json.chat } : c)));
    if (activeChat?.id === id) setActiveChat((c) => (c ? { ...c, ...json.chat } : c));
    return true;
  };

  const deleteChat = async (id: string) => {
    const res = await fetch(`/api/chats/${id}`, { method: "DELETE" });
    if (!res.ok) return false;
    setChats((list) => list.filter((c) => c.id !== id));
    if (activeChat?.id === id) startNewChat();
    return true;
  };

  // ---------------- Niche switcher ----------------
  const [switchOpen, setSwitchOpen] = useState(false);
  const nicheOptions = ALLOWED_NICHES.filter((n) => n.status === "live").map((n) => ({ id: n.id, name: n.name, inCollection: myNiches.has(n.id) }));
  const confirmSwitch = async ({ nicheId: next, scope, addToCollection }: { nicheId: string; scope: "here" | "everywhere"; addToCollection: boolean }) => {
    if (addToCollection) {
      await fetch("/api/my-niches", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche_id: next }) }).catch(() => {});
      myNiches.reload();
    }
    if (scope === "everywhere") writeActiveNiche(next);
    track("niche_switched", { nicheId: next, metadata: { from: "creator_engine", scope, added: addToCollection } });
    setSwitchOpen(false);
    setDrawerOpen(false);
    setActiveChat(null);
    setMessages([]);
    setError(null);
    const url = new URL(window.location.href);
    url.searchParams.set("niche", next);
    url.searchParams.delete("chat");
    window.history.replaceState(null, "", url.pathname + url.search);
    setNicheId(next);
  };

  // ---------------- Composer ----------------
  const [input, setInput] = useState(searchParams.get("context") || searchParams.get("topic") || "");
  const [attachments, setAttachments] = useState<ContextAttachment[]>([]);
  const [duration, setDuration] = useState<number>(DURATION.defaultSeconds);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  useEffect(() => () => abortRef.current?.abort(), []);

  // The engine fills the screen like an app. On iPhones the page is a little taller than the visible screen, so it
  // could scroll and slide the engine under the site header: lock the page scroll here (only the thread scrolls),
  // and snap back to the top after the keyboard closes.
  useEffect(() => {
    const html = document.documentElement;
    const body = document.body;
    const prev = { html: html.style.overflow, body: body.style.overflow, over: html.style.overscrollBehavior };
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    window.scrollTo(0, 0);
    const snap = () => setTimeout(() => window.scrollTo(0, 0), 50);
    window.addEventListener("focusout", snap);
    return () => {
      html.style.overflow = prev.html;
      body.style.overflow = prev.body;
      html.style.overscrollBehavior = prev.over;
      window.removeEventListener("focusout", snap);
    };
  }, []);

  const contextText = attachments.map((a) => `[Context: ${a.title}]\n${a.content}`).join("\n\n");
  const charCount = input.trim().length + contextText.length;
  const isOverLimit = charCount > MAX_NOTES_CHARS;

  // Grow the box with its text (up to its max height)
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  // Keep the newest message in view
  useEffect(() => {
    const t = threadRef.current;
    if (t) t.scrollTo({ top: t.scrollHeight, behavior: busy ? "auto" : "smooth" });
  }, [messages, busy]);

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData("text");
    if (text && text.trim().length > 250) {
      e.preventDefault();
      setAttachments((a) => [...a, { id: `ctx_${Date.now()}`, title: `${text.trim().slice(0, 36)}…`, content: text.trim() }]);
    }
  };

  // Pen icon on a card: /script-generator?fromVideo=<id>&niche=<niche> -> an original idea drafted from that video
  const fromVideoId = searchParams.get("fromVideo");
  const [sourceVideo, setSourceVideo] = useState<{ id: string; title: string; channel: string; platform: string; thumbnailUrl: string | null } | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [draftNote, setDraftNote] = useState<{ tone: "info" | "error"; text: string } | null>(null);
  const loadDraft = async (videoId: string) => {
    setDrafting(true);
    setDraftNote(null);
    try {
      const res = await fetch(`/api/video-draft?videoId=${encodeURIComponent(videoId)}&niche=${encodeURIComponent(searchParams.get("niche") || "")}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.text) throw new Error(data.error || "The idea could not be drafted right now.");
      setInput(data.text);
      setSourceVideo(data.video);
      if (data.evidence === "metadata") setDraftNote({ tone: "info", text: t("No transcript is available for this video, so this idea is based on its title, caption and stats.") });
    } catch (err: any) {
      setDraftNote({ tone: "error", text: t(err?.message || "The idea could not be drafted right now.") });
    } finally {
      setDrafting(false);
    }
  };
  useEffect(() => {
    if (fromVideoId) loadDraft(fromVideoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fromVideoId]);

  // 7-day web sources (added to the message as context)
  const [web, setWeb] = useState<{ open: boolean; loading: boolean; results: any[] }>({ open: false, loading: false, results: [] });
  const searchWeb = async () => {
    const topic = (input.trim().split("\n")[0] || niche?.name || "").slice(0, 80);
    setWeb({ open: true, loading: true, results: [] });
    try {
      const res = await fetch(`/api/search?topic=${encodeURIComponent(topic)}&niche=${encodeURIComponent(nicheId || "")}`);
      const data = res.ok ? await res.json() : { results: [] };
      setWeb({ open: true, loading: false, results: data.results || [] });
    } catch {
      setWeb({ open: true, loading: false, results: [] });
    }
  };

  // Typing suggestions (lightweight autocomplete): this niche's starters + this user's recent chat titles
  const suggestionPool = useMemo(
    () => [...(STARTERS[nicheId || ""] || GENERIC_STARTERS).map((s) => t(s)), ...chats.slice(0, 10).map((c) => c.title).filter((x) => x && x !== "New chat")],
    [nicheId, chats, t]
  );
  const suggestions = busy ? [] : matchSuggestions(input, suggestionPool, 3);

  // ---------------- Chat limit hand-over ----------------
  const [complete, setComplete] = useState<{ open: boolean; preparing: boolean; summary: string | null; error: string | null; next: ChatState | null }>({
    open: false,
    preparing: false,
    summary: null,
    error: null,
    next: null,
  });
  const prepareContinue = async (chatId: string) => {
    setComplete({ open: true, preparing: true, summary: null, error: null, next: null });
    try {
      const res = await fetch(`/api/chats/${chatId}/continue`, { method: "POST" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "Could not prepare the new chat.");
      setComplete({ open: true, preparing: false, summary: json.summary || json.chat?.seed_summary || "", error: null, next: json.chat });
      setChats((list) => [json.chat, ...list.filter((c) => c.id !== json.chat.id).map((c) => (c.id === chatId ? { ...c, status: "complete" as const } : c))]);
    } catch (e: any) {
      setComplete((s) => ({ ...s, preparing: false, error: e.message }));
    }
  };
  const continueInNewChat = () => {
    const next = complete.next;
    setComplete({ open: false, preparing: false, summary: null, error: null, next: null });
    if (next) openChat(next.id);
  };

  // ---------------- Sending ----------------
  const send = async (override?: string) => {
    const text = (override ?? input).trim();
    if ((!text && attachments.length === 0) || busy || !nicheId) return;
    if (isOverLimit) {
      setError(t("Your message and notes can be at most {max} characters.", { max: MAX_NOTES_CHARS.toLocaleString(lang === "fr" ? "fr-FR" : "en-US") }));
      return;
    }
    setError(null);
    setBusy(true);
    setProgress(null);
    const sentAttachments = attachments;
    const sentContext = contextText;
    setInput("");
    setAttachments([]);
    setWeb((w) => ({ ...w, open: false }));

    // Create the chat on the first message (no empty chats in the history)
    let chat = activeChat;
    if (!chat) {
      const res = await fetch("/api/chats", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ niche_id: nicheId }) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (json.code === "CHAT_STORAGE_MISSING") setStorageMissing(json.error);
        setError(json.error || "Could not start a chat.");
        setInput(text);
        setAttachments(sentAttachments);
        setBusy(false);
        return;
      }
      chat = json.chat as ChatState;
      setActiveChat(chat);
      setChats((list) => [chat!, ...list]);
      setUrlChat(chat.id);
      try {
        localStorage.setItem(lastChatKey(nicheId), chat.id);
      } catch {}
    }

    const savedBefore = messages.filter((m) => !m.id.startsWith("tmp_")).length;
    const tempUser: UiMessage = { id: `tmp_u_${Date.now()}`, role: "user", kind: "message", content: text || "(see attached notes)", meta: sentAttachments.length ? { attachments: sentAttachments.map((a) => ({ title: a.title })) } : null };
    const pendingId = `tmp_a_${Date.now()}`;
    setMessages((m) => [...m, tempUser, { id: pendingId, role: "assistant", kind: "pending", content: "", meta: null }]);
    const patchPending = (fn: (m: UiMessage) => UiMessage) => setMessages((list) => list.map((m) => (m.id === pendingId ? fn(m) : m)));

    const controller = new AbortController();
    abortRef.current = controller;
    let streamed = "";
    let settled = false; // a "done" or "error" event arrived

    /**
     * The phone's connection dropped (mobile data, app switch): the server keeps writing and saves the reply,
     * so fetch the chat until it appears. Gives up early if the message never reached the server.
     */
    const recover = async (): Promise<boolean> => {
      setProgress(t("Connection dropped. Getting your saved reply"));
      for (let i = 0; i < 75 && !controller.signal.aborted; i++) {
        await new Promise((r) => setTimeout(r, 4000));
        try {
          const res = await fetch(`/api/chats/${chat!.id}`, { cache: "no-store" });
          if (!res.ok) continue;
          const j = await res.json();
          const list: UiMessage[] = j.messages || [];
          const last = list[list.length - 1];
          if (list.length >= savedBefore + 2 && last?.role === "assistant") {
            setMessages(list);
            setActiveChat(j.chat);
            setChats((l) => [j.chat, ...l.filter((c) => c.id !== j.chat.id)]);
            return true;
          }
          if (i >= 3 && list.length === savedBefore) return false; // the message never arrived
        } catch {
          /* still offline: keep trying */
        }
      }
      return false;
    };

    try {
      const res = await fetch(`/api/chats/${chat.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: text, context: sentContext, attachments: sentAttachments.map((a) => ({ title: a.title, chars: a.content.length })), duration_seconds: duration }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        setMessages((list) => list.filter((m) => m.id !== pendingId && m.id !== tempUser.id));
        setInput(text);
        setAttachments(sentAttachments);
        if (json.code === "CHAT_FULL") {
          setActiveChat((c) => (c ? { ...c, status: "complete" } : c));
          prepareContinue(chat.id);
          return;
        }
        throw new Error(json.error || "Could not send your message.");
      }
      await readNdjson(res, (ev) => {
        if (ev.type === "user") setMessages((list) => list.map((m) => (m.id === tempUser.id ? ev.message : m)));
        else if (ev.type === "intent") {
          patchPending((m) => ({ ...m, meta: { intent: ev.intent, durationSeconds: ev.durationSeconds, revision: ev.revision } }));
        } else if (ev.type === "delta") {
          streamed += ev.text;
          patchPending((m) => ({ ...m, content: streamed }));
        } else if (ev.type === "rewind") {
          streamed = streamed.slice(0, Math.max(0, streamed.length - ev.chars));
          patchPending((m) => ({ ...m, content: streamed }));
        } else if (ev.type === "replace") {
          streamed = ev.text;
          patchPending((m) => ({ ...m, content: streamed }));
        } else if (ev.type === "progress") {
          setProgress(ev.stage === "plan" ? t("Planned {n} sections", { n: ev.sections }) : ev.stage === "section" ? t("Writing section {n} of {total}", { n: ev.index, total: ev.total }) : ev.stage === "hint" ? t("Adding filming tips") : null);
        } else if (ev.type === "error") {
          settled = true;
          patchPending((m) => ({ ...m, kind: "error", content: ev.error, meta: { code: ev.code, partial: streamed } }));
        } else if (ev.type === "done") {
          settled = true;
          setMessages((list) => list.map((m) => (m.id === pendingId ? ev.message : m)));
          if (ev.chat) {
            setActiveChat(ev.chat);
            setChats((list) => [ev.chat, ...list.filter((c) => c.id !== ev.chat.id)]);
            if (ev.chat.usage?.state === "full") prepareContinue(ev.chat.id);
          }
        }
      });
      if (!settled && !(await recover())) {
        // The stream closed without a final event and no saved reply turned up
        patchPending((m) => ({ ...m, kind: "error", content: t("The connection dropped before the reply arrived. Please try again.") }));
      }
    } catch (err: any) {
      if (controller.signal.aborted) {
        track("script_stopped", { nicheId });
        patchPending((m) => ({ ...m, kind: "error", content: streamed ? `${streamed}\n\n(${t("Stopped before the end.")})` : t("Stopped.") }));
      } else if (err instanceof TypeError && (await recover())) {
        // network error ("Load failed" on iPhone, "Failed to fetch" elsewhere): the saved reply was picked up
      } else {
        const network = err instanceof TypeError;
        patchPending((m) => ({
          ...m,
          kind: "error",
          content: network ? t("The connection dropped before the reply arrived. Please try again.") : err?.message || t("Something went wrong. Please try again."),
        }));
      }
    } finally {
      setBusy(false);
      setProgress(null);
      abortRef.current = null;
      billingUi.loadBilling();
    }

  };

  const stop = () => abortRef.current?.abort();

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Desktop: Enter sends, Shift+Enter new line. Phones: Enter is a new line; the send button sends.
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && !isTouch()) {
      e.preventDefault();
      send();
    } else if (e.key === "Tab" && suggestions[0] && !e.shiftKey) {
      e.preventDefault();
      setInput(suggestions[0]);
    }
  };

  // ---------------- Render ----------------
  const chatFull = activeChat ? activeChat.status === "complete" || activeChat.usage?.state === "full" : false;
  const lastScriptId = [...messages].reverse().find((m) => m.kind === "script")?.id;
  const firstName = (me.name || "").split(" ")[0];

  if (myNiches.loading || (!nicheId && myNiches.niches.length > 0)) {
    return (
      <div className="flex flex-1 items-center justify-center py-16">
        <MobiusLoader variant="general" size="md" label={t("Loading Creator Engine...")} />
      </div>
    );
  }
  if (!niche) {
    return (
      <div className="mx-auto max-w-md flex-1 px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-ink">{t("Pick a niche first")}</h1>
        <p className="mt-2 text-pencil">{t("The Creator Engine writes for your niche. Choose at least one to start.")}</p>
        <Link href="/niches" className="sk-btn-ink mt-6 inline-flex min-h-[48px] items-center px-6">
          {t("Choose niches")}
        </Link>
      </div>
    );
  }

  return (
    // Fixed to the screen below the header (height AND max-height: flex-1 alone lets the page grow past the screen
    // and pushes the message box out of view)
    <div className="flex h-[calc(100vh-5rem)] max-h-[calc(100vh-5rem)] w-full flex-1 flex-col overflow-hidden bg-paper supports-[height:100dvh]:h-[calc(100dvh-5rem)] supports-[height:100dvh]:max-h-[calc(100dvh-5rem)]">
      <div className="flex min-h-0 flex-1 gap-3 overflow-hidden p-2 sm:p-3">
        <ChatSidebar
          nicheName={niche.name}
          chats={chats}
          activeId={activeChat?.id ?? null}
          loading={chatsLoading}
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          onNewChat={startNewChat}
          onOpenChat={openChat}
          onRename={renameChat}
          onDelete={deleteChat}
          onSwitchNiche={() => setSwitchOpen(true)}
        />

        <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border-2 border-ink bg-white">
          {/* Top bar: chats drawer (phones), niche, chat title, new chat */}
          <div className="flex min-h-[52px] items-center gap-2 border-b border-line px-2 sm:px-3">
            <button type="button" onClick={() => setDrawerOpen(true)} className="flex h-11 w-11 items-center justify-center rounded-lg text-ink hover:bg-paper-deep lg:hidden" aria-label={t("Open your chats")}>
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <button type="button" onClick={() => setSwitchOpen(true)} className="block max-w-full truncate text-left text-[11px] font-bold uppercase tracking-wide text-pencil hover:text-ink lg:pointer-events-none" aria-label={t("Niche: {niche}. Switch niche", { niche: tx(niche.name) })}>
                {niche.name}
              </button>
              <p className="truncate text-sm font-extrabold text-ink">{activeChat?.title || "New chat"}</p>
            </div>
            <button type="button" onClick={startNewChat} className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-ink text-ink hover:bg-paper-deep lg:hidden" aria-label={t("New chat")}>
              <Plus className="h-5 w-5" />
            </button>
          </div>

          {/* Thread */}
          <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4 sm:px-5" aria-live="polite">
            {storageMissing && (
              <div role="alert" className="mx-auto mb-4 max-w-3xl rounded-xl border-2 border-ink bg-hl-yellow p-4 text-sm text-ink">
                {me.isAdmin ? (
                  <>
                    <p className="text-base font-extrabold">{t("Admin: switch on Creator Engine chats (one-time, about 2 minutes)")}</p>
                    <p className="mt-1">{t("The chat tables are not in the database yet, so nobody can chat. To fix it:")}</p>
                    <ol className="mt-2 list-decimal space-y-1 pl-5">
                      <li>Open your Supabase project, then <strong>{t("SQL Editor")}</strong>, then <strong>{t("New query")}</strong>.</li>
                      <li>
                        Paste the whole file <code className="rounded bg-white px-1">{t("supabase/migrations/20261203000001_creator_engine_chats.sql")}</code> from the
                        CreatorLab code.
                      </li>
                      <li>
                        Click <strong>{t("Run")}</strong>. The last result row should show three <code className="rounded bg-white px-1">{t("true")}</code> values.
                      </li>
                      <li>{t("Reload this page.")}</li>
                    </ol>
                    <p className="mt-2 text-xs">{t("It only adds new tables; nothing existing is changed. Users see a short “being set up” note until then.")}</p>
                  </>
                ) : (
                  <>
                    <p className="text-base font-extrabold">{t("The Creator Engine chat is being set up")}</p>
                    <p className="mt-1">{t("Please check back a little later. Your niches, saved creators and scripts are safe.")}</p>
                  </>
                )}
              </div>
            )}
            {loadingChat ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-pencil" />
              </div>
            ) : storageMissing ? null : messages.length === 0 ? (
              <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center py-6 text-center">
                <h1 className="text-2xl font-extrabold text-ink sm:text-3xl">
                  {lang === "fr" ? (
                    <>
                      {firstName ? `${firstName}, que créons-nous en ` : "Que créons-nous en "}
                      <span className="whitespace-nowrap"><span className="hl-yellow">{tx(niche.name)}</span> ?</span>
                    </>
                  ) : (
                    <>
                      {firstName ? `${firstName}, what` : "What"} are we making in <span className="whitespace-nowrap"><span className="hl-yellow">{niche.name}</span>?</span>
                    </>
                  )}
                </h1>
                <p className="mt-3 max-w-md text-sm text-pencil sm:text-base">
                  {t("Ask for a script, ideas or advice. I remember everything in this chat, so you can build on it: “make it shorter”, “new hook”, “in French”.")}
                </p>
                {activeChat?.seed_summary && (
                  <details className="mt-5 w-full rounded-xl border border-line bg-paper-deep p-3 text-left">
                    <summary className="cursor-pointer text-sm font-bold text-ink">{t("Continued from your previous chat")}</summary>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{activeChat.seed_summary}</p>
                  </details>
                )}
                <div className="mt-6 grid w-full grid-cols-1 gap-2 text-left sm:grid-cols-2">
                  {(STARTERS[niche.id] || GENERIC_STARTERS).slice(0, 4).map((s) => t(s)).map((s) => (
                    <button key={s} type="button" onClick={() => { setInput(s); inputRef.current?.focus(); }} className="min-h-[48px] rounded-xl border-2 border-ink bg-white p-3 text-sm text-ink hover:bg-paper-deep">
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <ol className="mx-auto max-w-3xl space-y-6">
                {activeChat?.seed_summary && (
                  <li>
                    <details className="rounded-xl border border-line bg-paper-deep p-3">
                      <summary className="cursor-pointer text-sm font-bold text-ink">{t("Continued from your previous chat")}</summary>
                      <p className="mt-2 whitespace-pre-wrap text-sm text-ink">{activeChat.seed_summary}</p>
                    </details>
                  </li>
                )}
                {messages.map((m, i) => (
                  <li key={m.id} className="flex items-start gap-3">
                    {m.role === "user" ? <UserAvatar name={me.name} avatarUrl={me.avatarUrl} /> : <AssistantAvatar />}
                    <div className="min-w-0 flex-1">
                      <p className="mb-1 text-xs font-extrabold text-ink">
                        {m.role === "user" ? t("You") : "CreatorLab"}
                        {m.kind === "clarify" && <span className="sk-pill ml-2 align-middle">{t("Quick question")}</span>}
                      </p>
                      {m.role === "user" ? (
                        <div className="rounded-2xl rounded-tl-sm bg-paper-deep px-4 py-3">
                          <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{m.content}</p>
                          {Array.isArray(m.meta?.attachments) && m.meta!.attachments.length > 0 && (
                            <p className="mt-2 flex items-center gap-1 text-xs text-pencil">
                              <Paperclip className="h-3 w-3" /> {plural(m.meta!.attachments.length, "{count} attached note", "{count} attached notes")}
                            </p>
                          )}
                        </div>
                      ) : m.kind === "pending" ? (
                        m.content ? (
                          m.meta?.intent === "script" ? <ScriptText text={m.content} streaming /> : <ChatText text={m.content} streaming />
                        ) : (
                          <p className="text-[15px] text-pencil">
                            {m.meta?.intent === "script"
                              ? t(m.meta?.revision ? "Revising your {length} script with the {niche} rules" : "Writing your {length} script with the {niche} rules", { length: formatDuration(m.meta?.durationSeconds || duration), niche: tx(niche.name) })
                              : t("Thinking")}
                            {progress ? ` · ${progress}` : ""}
                            <span className="sk-caret" aria-hidden="true" />
                          </p>
                        )
                      ) : m.kind === "script" ? (
                        <ScriptMessage script={m.content} meta={(m.meta || {}) as ScriptMeta} nicheId={niche.id} isLatest={m.id === lastScriptId} />
                      ) : m.kind === "error" ? (
                        <div className="space-y-2">
                          <p className="whitespace-pre-wrap text-[15px] text-red-700">{tx(m.content)}</p>
                          {messages[i - 1]?.role === "user" && (
                            <button type="button" onClick={() => setInput(messages[i - 1].content)} className="sk-btn-ghost -ml-3 flex min-h-[40px] items-center gap-1.5 text-xs">
                              <RotateCcw className="h-3.5 w-3.5" /> {t("Put my message back in the box")}
                            </button>
                          )}
                        </div>
                      ) : (
                        <ChatText text={m.content} />
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* 7-Day web sources panel (sits on top of the input) */}
          {web.open && (
            <div className="max-h-56 shrink-0 overflow-y-auto border-t border-line bg-white px-3 py-2">
              <div className="mb-2 flex items-center justify-between border-b border-line pb-2 text-xs font-bold text-ink">
                <span className="flex items-center gap-1.5">
                  <Radio className="h-3.5 w-3.5 text-score" /> {t("Web sources from the last 7 days ({count})", { count: web.results.length })}
                </span>
                <button type="button" onClick={() => setWeb((w) => ({ ...w, open: false }))} className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-paper-deep" aria-label={t("Close web sources")}>
                  <X className="h-4 w-4" />
                </button>
              </div>
              {web.loading ? (
                <div className="flex justify-center py-4">
                  <MobiusLoader size="sm" label={t("Searching the last 7 days...")} />
                </div>
              ) : web.results.length === 0 ? (
                <p className="py-2 text-center text-xs text-pencil">{t("No recent articles for this. Type a topic in the box, then search again.")}</p>
              ) : (
                <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {web.results.map((art: any) => (
                    <li key={art.id} className="rounded-xl border border-line p-2.5 text-xs">
                      <div className="flex justify-between text-[11px] text-pencil">
                        <span className="truncate font-bold">{art.sourceName}</span>
                        <span>{art.relativeTime}</span>
                      </div>
                      <a href={art.url} target="_blank" rel="noopener noreferrer" className="mt-1 line-clamp-1 font-semibold text-ink hover:underline">
                        {art.title} <ExternalLink className="inline h-3 w-3" />
                      </a>
                      <p className="mt-1 line-clamp-2 text-pencil">{art.snippet}</p>
                      <button
                        type="button"
                        onClick={() =>
                          setAttachments((a) => [...a, { id: `ctx_${art.id}`, title: `${art.sourceName}: ${String(art.title).slice(0, 32)}…`, content: `[Source: ${art.sourceName} | ${art.relativeTime} | ${art.url}]\n${art.snippet}` }])
                        }
                        className="mt-1.5 min-h-[36px] rounded-lg border-2 border-ink px-2 font-semibold text-ink hover:bg-paper-deep"
                      >
                        {attachments.some((a) => a.id === `ctx_${art.id}`) ? (
                          <span className="flex items-center gap-1">
                            <Check className="h-3 w-3" /> {t("Added")}
                          </span>
                        ) : (
                          "+ Add to my message"
                        )}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Composer (Context Window & Notes) */}
          <div className="shrink-0 border-t border-line bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:p-3">
            {billingUi.ui}
            {activeChat && !chatFull && activeChat.usage?.state === "warn" && <ChatLimitWarning messages={activeChat.usage.messages} onStartNew={() => prepareContinue(activeChat.id)} />}
            {storageMissing ? null : chatFull && activeChat ? (
              <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-ink bg-paper-deep p-3 text-sm text-ink">
                <span className="font-semibold">{t("This chat is complete.")}</span>
                <button type="button" onClick={() => prepareContinue(activeChat.id)} className="sk-btn-ink min-h-[44px] px-4 text-sm">
                  {t("Continue in new chat")}
                </button>
              </div>
            ) : (
              <div className="mx-auto max-w-3xl rounded-2xl border-2 border-ink bg-white p-2 focus-within:ring-2 focus-within:ring-accent/30 sm:p-3">
                {(sourceVideo || drafting) && (
                  <div className="mb-2 flex min-h-[44px] items-center gap-2.5 border-b border-line pb-2">
                    {sourceVideo ? (
                      <>
                        <span className="relative h-9 w-14 shrink-0 overflow-hidden rounded border border-line bg-paper-deep">
                          {sourceVideo.thumbnailUrl && <ThumbImage src={sourceVideo.thumbnailUrl} alt="" sizes="64px" />}
                        </span>
                        <span className="min-w-0 flex-1 text-xs text-ink">
                          <span className="block font-bold">{t("Inspired by")}</span>
                          <span className="block truncate text-pencil">
                            {sourceVideo.title} · {sourceVideo.channel}
                          </span>
                        </span>
                        <button type="button" onClick={() => setSourceVideo(null)} className="flex h-9 w-9 items-center justify-center rounded-lg text-pencil hover:bg-paper-deep" aria-label={t("Remove source video")}>
                          <X className="h-4 w-4" />
                        </button>
                      </>
                    ) : (
                      <span className="flex items-center gap-2 text-xs font-semibold text-pencil">
                        <Loader2 className="h-4 w-4 animate-spin" /> {t("Drafting an original idea from this video…")}
                      </span>
                    )}
                  </div>
                )}
                {draftNote && (
                  <p className={`mb-2 rounded-lg px-3 py-2 text-xs ${draftNote.tone === "error" ? "border border-red-300 bg-red-50 text-red-700" : "bg-paper-deep text-ink"}`}>{tx(draftNote.text)}</p>
                )}
                {attachments.length > 0 && (
                  <div className="mb-2 flex max-h-20 flex-wrap gap-1.5 overflow-y-auto border-b border-line pb-2">
                    {attachments.map((a) => (
                      <span key={a.id} className="inline-flex items-center gap-1.5 rounded-lg border-2 border-ink bg-paper-deep px-2 py-1 text-[11px] text-ink">
                        <Paperclip className="h-3 w-3" />
                        <span className="max-w-[150px] truncate font-semibold">{a.title}</span>
                        <button type="button" onClick={() => setAttachments((list) => list.filter((x) => x.id !== a.id))} className="flex h-7 w-7 items-center justify-center text-pencil hover:text-red-700" aria-label={t("Remove {name}", { name: a.title })}>
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {suggestions.length > 0 && (
                  <div className="mb-1.5 flex gap-1.5 overflow-x-auto pb-1" aria-label={t("Suggestions")}>
                    {suggestions.map((s) => (
                      <button key={s} type="button" onClick={() => { setInput(s); inputRef.current?.focus(); }} className="min-h-[36px] shrink-0 rounded-full border border-line bg-paper-deep px-3 text-xs text-ink hover:border-ink">
                        {s}
                      </button>
                    ))}
                  </div>
                )}

                <label htmlFor="engine-message" className="sr-only">
                  {t("Message the Creator Engine")}
                </label>
                <textarea
                  id="engine-message"
                  name="message"
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={onKeyDown}
                  onPaste={handlePaste}
                  rows={1}
                  disabled={drafting}
                  spellCheck
                  autoCorrect="on"
                  autoCapitalize="sentences"
                  autoComplete="on"
                  inputMode="text"
                  enterKeyHint={isTouch() ? "enter" : "send"}
                  placeholder={drafting ? t("Drafting…") : t("Ask for a script, ideas or advice for {niche}", { niche: tx(niche.name) })}
                  className="max-h-[200px] min-h-[44px] w-full resize-none border-0 bg-transparent text-base leading-relaxed text-ink placeholder:text-pencil-light focus:outline-none"
                />

                <div className="mt-1 flex items-center gap-2 border-t border-line pt-2">
                  <div className="min-w-0 flex-1"><DurationPicker value={duration} onChange={setDuration} /></div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => (web.open ? setWeb((w) => ({ ...w, open: false })) : searchWeb())}
                      className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-ink ${web.open ? "bg-ink text-white" : "bg-white text-ink hover:bg-paper-deep"}`}
                      title={t("Search web sources from the last 7 days")}
                      aria-label={t("Search web sources from the last 7 days")}
                    >
                      {web.loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    </button>
                    <span className={`hidden text-[11px] tabular-nums sm:inline ${isOverLimit ? "font-bold text-red-700" : "text-pencil"}`}>
                      {charCount.toLocaleString()} / {MAX_NOTES_CHARS.toLocaleString()}
                    </span>
                    {busy ? (
                      <button type="button" onClick={stop} className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-white" title={t("Stop")} aria-label={t("Stop writing")}>
                        <Square className="h-4 w-4 fill-current" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => send()}
                        disabled={(!input.trim() && attachments.length === 0) || isOverLimit || Boolean(billingUi.blockedNow)}
                        className="flex h-11 w-11 items-center justify-center rounded-full bg-ink text-white disabled:opacity-30"
                        title={t("Send")}
                        aria-label={t("Send message")}
                      >
                        <ArrowUp className="h-5 w-5" />
                      </button>
                    )}
                  </div>
                </div>
                {isOverLimit && (
                  <p className="mt-2 flex items-center gap-1.5 rounded-lg border border-red-300 bg-red-50 p-2 text-xs text-red-700">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {t("Limit reached (5,000 characters max). Shorten your message or remove a note.")}
                  </p>
                )}
              </div>
            )}
            {error && (
              <p role="alert" className="mx-auto mt-2 max-w-3xl rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
                {tx(error)}
              </p>
            )}
          </div>
        </main>
      </div>

      <NicheSwitchModal open={switchOpen} currentId={niche.id} options={nicheOptions} onCancel={() => setSwitchOpen(false)} onConfirm={confirmSwitch} />
      <ChatCompleteModal
        open={complete.open}
        preparing={complete.preparing}
        summary={complete.summary}
        error={complete.error}
        onContinue={continueInNewChat}
        onRetry={() => activeChat && prepareContinue(activeChat.id)}
        onClose={() => setComplete((s) => ({ ...s, open: false }))}
      />
    </div>
  );
}

export default function ScriptGeneratorPage() {
  const { t } = useLanguage();
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl flex-1 px-4 py-16 text-center">
          <MobiusLoader variant="general" size="md" label={t("Loading Creator Engine...")} />
        </div>
      }
    >
      <ScriptGeneratorContent />
    </Suspense>
  );
}
