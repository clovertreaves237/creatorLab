import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { getNicheById, isLiveNiche } from "@/lib/constants/niches";
import { takeToken } from "@/lib/http/rate-limit";
import { getNicheTrainingPack } from "@/lib/training/rules";
import { streamScriptFromGemini, finalizeStreamedScript } from "@/lib/scripts/gemini";
import { getRecentScriptsForNiche, saveGeneratedScript } from "@/lib/scripts/storage";
import { reserveScriptQuota, recordRequestIfNeeded, releaseScriptSlot } from "@/lib/scripts/quota";
import { classifyByRules, fallbackIntent, fromAiJson, INTENT_SCHEMA, INTENT_SYSTEM, type IntentResult } from "@/lib/chat/intent";
import { complete, geminiKey, parseJson, stream as streamLlm, LlmError } from "@/lib/chat/llm";
import { compactRules, writeLongScript, sectionsFromScript } from "@/lib/chat/longform";
import { autoTitle, bringToLifeHint, chatSystemPrompt, conversationDigest, historyTurns, type StoredMessage } from "@/lib/chat/engine";
import { loadCreatorProfile, profileForPrompt } from "@/lib/chat/profile";
import { approvedExamples, examplesForPrompt, recentOwnTopics } from "@/lib/chat/examples";
import { addMessage, bumpChat, getChat, getMessages, isMissingTable, storageMissingResponse, usageOf, type ChatRow } from "@/lib/chat/store";
import { DURATION, MAX_MESSAGE_CHARS, chatLimitState, clampDuration, runtimeSeconds, spokenWordCount } from "@/lib/chat/config";
import { getLang } from "@/lib/i18n/server";
import { translate } from "@/lib/i18n/translate";

export const dynamic = "force-dynamic";
// Long scripts are written section by section; give them time (Vercel caps this at the plan's maximum).
export const maxDuration = 300;

const isUuid = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

/**
 * POST /api/chats/:id/messages { content, context?, attachments?, duration_seconds? }
 * Saves the user's message, decides the intent (script / chat / clarify), then streams the reply as
 * newline-delimited JSON events:
 *   {type:"user", message}         the saved user message
 *   {type:"intent", intent, ...}   what CreatorLab decided to do
 *   {type:"delta", text}           reply text as it is written ({type:"rewind", chars} = remove the last chars)
 *   {type:"progress", ...}         long scripts: which section is being written
 *   {type:"done", message, chat}   the saved reply and the chat's new usage
 *   {type:"error", error, code?}   something failed (the reason is also saved in the chat)
 */
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  // The site language guides the reply language (read here, inside the request)
  const siteLang = await getLang();
  const { account } = gate;
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: "Chat not found." }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const content = typeof body?.content === "string" ? body.content.trim() : "";
  const context = typeof body?.context === "string" ? body.context.trim() : "";
  const attachments = Array.isArray(body?.attachments)
    ? body.attachments.slice(0, 10).map((a: any) => ({ title: String(a?.title || "").slice(0, 80), chars: Number(a?.chars) || 0 }))
    : [];
  if (!content && !context) return NextResponse.json({ error: "Write a message first." }, { status: 400 });
  if (content.length + context.length > MAX_MESSAGE_CHARS) {
    return NextResponse.json({ error: `Your message and notes can be at most ${MAX_MESSAGE_CHARS.toLocaleString()} characters.` }, { status: 400 });
  }
  const requestedDuration = Number.isFinite(Number(body?.duration_seconds)) ? clampDuration(Number(body.duration_seconds)) : null;

  if (!takeToken(`chat:${account.userId}`, 120, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "You have sent a lot of messages this hour. Please take a short break and try again." }, { status: 429 });
  }

  const db = await createClient();
  const { data: chat, error: chatErr } = await getChat(db, id);
  if (isMissingTable(chatErr)) return storageMissingResponse();
  if (!chat) return NextResponse.json({ error: "Chat not found." }, { status: 404 });
  if (!isLiveNiche(chat.niche_id)) return NextResponse.json({ error: "This niche is not live." }, { status: 400 });
  if (chat.status === "complete" || chatLimitState({ messages: chat.message_count, tokens: chat.token_estimate }) === "full") {
    return NextResponse.json({ error: "This chat is complete. Continue in a new chat.", code: "CHAT_FULL", chat: { ...chat, usage: usageOf(chat) } }, { status: 409 });
  }

  const { data: earlier } = await getMessages(db, id);
  const history = ((earlier as StoredMessage[]) || []).map((m) => ({ role: m.role, kind: m.kind, content: m.content, meta: m.meta }));
  const userText = content || "(see attached notes)";
  const { data: userMsg, error: insErr } = await addMessage(db, {
    chat_id: id,
    user_id: account.userId,
    role: "user",
    kind: "message",
    content: userText,
    meta: { ...(context ? { context } : {}), ...(attachments.length ? { attachments } : {}), ...(requestedDuration ? { duration_seconds: requestedDuration } : {}) },
  });
  if (insErr || !userMsg) {
    console.error("[chats] could not save message:", insErr?.message);
    return NextResponse.json({ error: "Could not send your message. Please try again." }, { status: 500 });
  }

  const niche = getNicheById(chat.niche_id)!;
  const encoder = new TextEncoder();
  const isFirstMessage = (chat.message_count || 0) === 0;

  const responseStream = new ReadableStream({
    async start(controller) {
      // The reply is written and saved even if the phone's connection drops (mobile data, app switch):
      // generation is NOT tied to the request. The phone then picks the saved reply up from the chat.
      // Only a hard time limit stops it.
      const work = new AbortController();
      const hardStop = setTimeout(() => work.abort(), 290_000);
      let clientGone = false;
      const send = (event: object) => {
        if (clientGone) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          clientGone = true; // keep working; the reply is saved below
        }
      };
      let current: ChatRow = chat;
      let replyText = "";
      const finish = async (kind: string, text: string, meta: Record<string, any>, title: string | null) => {
        const { data: saved } = await addMessage(db, { chat_id: id, user_id: account.userId, role: "assistant", kind, content: text, meta });
        current = await bumpChat(db, current, { messages: 2, text: userText + context + text }, isFirstMessage ? title : null);
        send({ type: "done", message: saved, chat: { ...current, usage: usageOf(current) } });
      };

      try {
        send({ type: "user", message: userMsg });
        if (!geminiKey()) throw new LlmError("The AI service is not configured on the server.");

        const profile = await loadCreatorProfile(db, account.userId);
        const profileText = `${profileForPrompt(profile, niche.name)}
CreatorLab is set to ${siteLang === "fr" ? "French" : "English"}: reply and write scripts in ${siteLang === "fr" ? "French" : "English"} unless the user writes in another language or asks for one.`;
        const lastReply = [...history].reverse().find((m) => m.role === "assistant" && m.kind !== "error");
        const lastWasScript = lastReply?.kind === "script";
        const latest: StoredMessage = { role: "user", kind: "message", content: userText, meta: context ? { context } : null };
        const turns = historyTurns([...history, latest], chat.seed_summary);

        // 1. Intent: rules first, then the AI; when unsure, ask
        let intent: IntentResult | null = classifyByRules(content || context.slice(0, 300), lastWasScript);
        if (!intent) {
          try {
            const raw = await complete(INTENT_SYSTEM, turns.slice(-8), { json: true, schema: INTENT_SCHEMA, maxTokens: 300, temperature: 0, timeoutMs: 12_000, signal: work.signal });
            intent = fromAiJson(parseJson(raw), content);
          } catch (e) {
            if (work.signal.aborted) throw e;
          }
          intent = intent || fallbackIntent(content);
        }
        // A request with only attached notes and no words: treat as a script request about the notes
        if (!content && context && intent.intent !== "script") intent = { ...intent, intent: "script", topic: context.split("\n")[0].slice(0, 80) };

        const duration = clampDuration(intent.durationSeconds ?? requestedDuration ?? DURATION.defaultSeconds);
        send({ type: "intent", intent: intent.intent, topic: intent.topic, durationSeconds: intent.intent === "script" ? duration : null, revision: intent.revision });

        // 2a. Clarify: one short question
        if (intent.intent === "clarify") {
          replyText = translate(siteLang, intent.question || "Could you tell me a bit more about what you want to make?");
          send({ type: "delta", text: replyText });
          await finish("clarify", replyText, { intent_source: intent.source }, autoTitle(userText, null));
          return;
        }

        // 2b. Conversation: brief, personal, builds on the chat
        if (intent.intent === "chat") {
          const gen = streamLlm(chatSystemPrompt(profileText, niche.name), turns, { maxTokens: 900, temperature: 0.7, signal: work.signal });
          let step = await gen.next();
          while (!step.done) {
            replyText += step.value;
            send({ type: "delta", text: step.value });
            step = await gen.next();
          }
          replyText = replyText.trim();
          await finish("chat", replyText, { intent_source: intent.source }, autoTitle(userText, null));
          return;
        }

        // 2c. Script: check the daily limit first (no AI call when refused)
        const previousScript = intent.revision ? [...history].reverse().find((m) => m.role === "assistant" && m.kind === "script") : null;
        const topic = (intent.topic || (previousScript?.meta?.topic as string) || autoTitle(userText, null)).slice(0, 200);
        const quota = await reserveScriptQuota(db, account, chat.niche_id, topic);
        if (!quota.ok) {
          replyText = quota.error;
          send({ type: "error", error: quota.error, code: quota.code || (quota.status === 503 ? "UNAVAILABLE" : "LIMIT"), nextAt: quota.nextAt ?? null });
          await finish("error", replyText, { code: quota.code || null, next_at: quota.nextAt ?? null }, autoTitle(userText, intent.topic));
          return;
        }

        try {
          // Phase 4 retrieval: the user's own recent topics + approved examples from the curated library
          const [ownTopics, examples] = await Promise.all([
            recentOwnTopics(db, account.userId, chat.niche_id).catch(() => []),
            approvedExamples(db, chat.niche_id, duration).catch(() => []),
          ]);
          const chatContext = [
            "ABOUT THE CREATOR (tailor the script to them):",
            profileText,
            ownTopics.length ? `
THEIR RECENT SCRIPT TOPICS IN THIS NICHE (build on them; do not repeat them): ${ownTopics.join("; ")}` : "",
            examplesForPrompt(examples) ? `
${examplesForPrompt(examples)}` : "",
            history.length || chat.seed_summary ? `\nTHE CONVERSATION SO FAR (build on it; keep agreed facts, tone and offers):\n${conversationDigest(history, chat.seed_summary)}` : "",
            previousScript ? `\nREVISION: rewrite the previous script below according to the user's latest message. Keep what they did not ask to change.\nPREVIOUS SCRIPT:\n${previousScript.content.slice(0, 8000)}` : "",
            `\nLATEST REQUEST: ${userText}`,
          ]
            .filter(Boolean)
            .join("\n");
          const notes = [context, content].filter(Boolean).join("\n\n").slice(0, MAX_MESSAGE_CHARS);
          const pack = await getNicheTrainingPack(chat.niche_id);
          let script = "";
          let sections: Array<{ timingMark: string; sectionName: string; content: string }> = [];

          if (duration <= DURATION.onePassMaxSeconds) {
            // Original one-pass writer (same training documents and rules as before)
            const past = await getRecentScriptsForNiche(chat.niche_id, 14, account.userId);
            const pastHooks = past.map((s) => s.hook).filter(Boolean);
            const repeatCount = past.filter((s) => s.topic.trim().toLowerCase() === topic.trim().toLowerCase()).length;
            const gen = streamScriptFromGemini({
              apiKey: geminiKey()!,
              rules: pack.combinedRulesText,
              topic,
              notes,
              pastHooks,
              targetDuration: duration,
              repeatCount,
              chatContext,
              signal: work.signal,
            });
            let step = await gen.next();
            while (!step.done) {
              const ev = step.value;
              if (ev.type === "rewind") {
                replyText = replyText.slice(0, Math.max(0, replyText.length - ev.chars));
                send({ type: "rewind", chars: ev.chars });
              } else {
                replyText += ev.text;
                send({ type: "delta", text: ev.text });
              }
              step = await gen.next();
            }
            const result = finalizeStreamedScript(replyText, duration);
            script = result.script;
            sections = result.sections;
          } else {
            // Long script: outline, then section by section with word budgets
            const gen = writeLongScript({ rulesText: compactRules(pack), topic, request: notes || userText, chatContext, durationSeconds: duration, signal: work.signal });
            let step = await gen.next();
            while (!step.done) {
              const ev = step.value;
              if (ev.type === "plan") send({ type: "progress", stage: "plan", sections: ev.sections.length });
              else {
                replyText += ev.text;
                send({ type: "delta", text: ev.text });
                send({ type: "progress", stage: "section", index: ev.index + 1, total: ev.total });
              }
              step = await gen.next();
            }
            script = step.value.script;
            sections = sectionsFromScript(script);
          }

          if (script !== replyText) send({ type: "replace", text: script });
          const words = spokenWordCount(script);
          const runtime = runtimeSeconds(words);
          send({ type: "progress", stage: "hint" });
          const hint = await bringToLifeHint(script, niche.name, profileText, work.signal);

          await recordRequestIfNeeded(db, quota.requestId, account.userId, chat.niche_id, topic);
          const hookMatch = script.match(/\[\d+:\d+(?::\d+)?\s*-\s*\d+:\d+(?::\d+)?\][^\n:]*:?\s*([^\n]+)/);
          const saved = await saveGeneratedScript({
            userId: account.userId,
            nicheId: chat.niche_id,
            topic,
            script,
            hook: (hookMatch ? hookMatch[1] : script.slice(0, 100)).trim().slice(0, 300),
            totalSpokenSeconds: runtime,
            wordCount: words,
            client: db,
            chatId: id,
            input: [content, context].filter(Boolean).join("\n\n"),
            durationSeconds: duration,
          });
          try {
            await db.from("activity_events").insert({
              user_id: account.userId,
              event_type: "script_generated",
              niche_id: chat.niche_id,
              target: topic.slice(0, 300),
              metadata: { words, seconds: runtime, requested_seconds: duration, script_id: saved?.id ?? null, chat_id: id },
            });
          } catch {
            /* tracking never breaks generation */
          }
          replyText = script;
          await finish(
            "script",
            script,
            { topic, duration_seconds: duration, word_count: words, runtime_seconds: runtime, sections, hint, script_id: saved?.id ?? null, revision: intent.revision, examples_used: examples.length },
            autoTitle(userText, topic)
          );
        } catch (genErr) {
          await releaseScriptSlot(db, quota.requestId); // failed scripts do not count
          throw genErr;
        }
      } catch (err: any) {
        const stopped = work.signal.aborted; // only the hard time limit
        const message = stopped ? "This took too long and was stopped. Please try again, or ask for a shorter script." : err instanceof LlmError ? err.message : err?.message || "Something went wrong. Please try again.";
        if (!stopped) console.error("[chats] reply failed:", String(err?.message || err).slice(0, 300));
        try {
          send({ type: "error", error: message });
        } catch {
          /* client gone */
        }
        // Keep the conversation consistent: save what happened (partial text is kept when stopped)
        try {
          const kept = replyText.trim();
          await addMessage(db, {
            chat_id: id,
            user_id: account.userId,
            role: "assistant",
            kind: "error",
            content: stopped && kept ? `${kept}\n\n(Stopped before the end.)` : message,
            meta: { stopped },
          });
          await bumpChat(db, current, { messages: 2, text: userText + context + kept }, isFirstMessage ? autoTitle(userText, null) : null);
        } catch {
          /* nothing more to do */
        }
      } finally {
        clearTimeout(hardStop);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      }
    },
  });

  return new Response(responseStream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  });
}
