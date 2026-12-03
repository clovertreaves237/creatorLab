import "server-only";
import { complete, type Turn } from "./llm";

/** One stored message, as the engine needs it. */
export interface StoredMessage {
  role: "user" | "assistant";
  kind: string;
  content: string;
  meta?: Record<string, any> | null;
}

const OLD_SCRIPT_CHARS = 900;

/**
 * Turns the chat into model turns: the summary of the previous chat first (if any), then every message.
 * The latest script is kept whole (so "make it shorter" works); older scripts are shortened to save room.
 */
export function historyTurns(messages: StoredMessage[], seedSummary: string | null): Turn[] {
  const turns: Turn[] = [];
  if (seedSummary) {
    turns.push({ role: "user", text: `Summary of our previous chat (continue from here):\n${seedSummary}` });
    turns.push({ role: "model", text: "Got it. I have the summary and will continue from there." });
  }
  const lastScript = [...messages].reverse().find((m) => m.role === "assistant" && m.kind === "script");
  for (const m of messages) {
    if (m.kind === "error") continue;
    let text = m.content;
    if (m.role === "user" && m.meta?.context) text += `\n\n[Attached notes]\n${String(m.meta.context).slice(0, 5000)}`;
    if (m.role === "assistant" && m.kind === "script" && m !== lastScript && text.length > OLD_SCRIPT_CHARS) {
      text = `${text.slice(0, OLD_SCRIPT_CHARS)}\n[earlier script shortened]`;
    }
    turns.push({ role: m.role === "user" ? "user" : "model", text });
  }
  return turns;
}

/** The conversation as plain text for prompts that take it as context (script writers). */
export function conversationDigest(messages: StoredMessage[], seedSummary: string | null, maxChars = 6000): string {
  const parts: string[] = [];
  if (seedSummary) parts.push(`Summary of the previous chat:\n${seedSummary}`);
  for (const m of messages.slice(-12)) {
    if (m.kind === "error") continue;
    const who =
      m.role === "user"
        ? "User"
        : m.kind === "script"
          ? `CreatorLab [SCRIPT WRITTEN: ${m.meta?.topic || "untitled"}${m.meta?.duration_seconds ? `, ${m.meta.duration_seconds}s` : ""}]`
          : "CreatorLab";
    const body = m.kind === "script" ? `${m.content.slice(0, 700)}${m.content.length > 700 ? " [...]" : ""}` : m.content.slice(0, 1200);
    parts.push(`${who}: ${body}`);
  }
  const text = parts.join("\n\n");
  return text.length > maxChars ? text.slice(text.length - maxChars) : text;
}

export function chatSystemPrompt(profileText: string, nicheName: string): string {
  return `You are CreatorLab's Creator Engine assistant. CreatorLab helps short-form creators in Cameroon and across Africa learn from outlier videos and write their own timed scripts.

About the user (use it to tailor every answer; when it helps, say so naturally, for example "Since you chose ${nicheName} and want to grow your followers, I'd..."):
${profileText}

How to answer:
- Reply conversationally and briefly: usually 2 to 5 short sentences, or up to 5 short bullet lines starting with "- ". Longer only if they ask for detail.
- Build on the earlier messages in this chat; refer back to what they said or the scripts already written.
- Do NOT write a full timed script here. If they seem to want one, give the angle in a line and offer: "Want me to write it? Tell me the length."
- Give concrete, practical advice for their niche and platforms. Never invent statistics, prices or facts about CreatorLab.
- Plain text. No markdown headings, no bold, no emoji.
- Reply in the language the user writes in; if unclear, use the CreatorLab language given above.`;
}

/** 2 to 3 short lines on delivery, visuals or filming for THIS script. */
export async function bringToLifeHint(script: string, nicheName: string, profileText: string, signal?: AbortSignal): Promise<string | null> {
  try {
    const text = await complete(
      `You coach short-form video creators. Give practical filming advice for one specific script.`,
      [
        {
          role: "user",
          text: `Niche: ${nicheName}
${profileText}

Script:
${script.slice(0, 6000)}

Write exactly 2 or 3 lines, each under 22 words, specific to THIS script (mention its hook or a moment in it):
Delivery: ...
Visuals: ...
Filming: ...
Plain text, no markdown, no emoji, nothing else.`,
        },
      ],
      { maxTokens: 300, temperature: 0.6, signal, timeoutMs: 15_000 }
    );
    const lines = text
      .split("\n")
      .map((l) => l.replace(/^[-*\s]+/, "").replace(/\*\*/g, "").trim())
      .filter((l) => /^(delivery|visuals?|filming|b-roll|camera|tip)\s*:/i.test(l))
      .slice(0, 3);
    return lines.length ? lines.join("\n") : null;
  } catch {
    return null; // the hint is optional; never fail the script because of it
  }
}

/** Concise hand-over summary when a chat is full: goals, decisions, scripts written, preferences. */
export async function summarizeChat(messages: StoredMessage[], seedSummary: string | null, nicheName: string): Promise<string> {
  const transcript = conversationDigest(messages, seedSummary, 20_000);
  const text = await complete(
    `You write hand-over notes so a new chat can continue exactly where an old one stopped.`,
    [
      {
        role: "user",
        text: `Niche: ${nicheName}
Chat:
${transcript}

Write a concise summary (max 220 words) with these four labelled parts, plain text:
Goals: what the user is trying to achieve.
Decisions: what was agreed (angles, tone, offers, lengths).
Scripts written: one line each (topic and length), most recent last. List ONLY messages marked [SCRIPT WRITTEN]; a script the user only asked for next goes under Decisions or Preferences. Write "none yet" if there are none.
Preferences: style, language, platform, things to avoid.
Keep names of their business, products and places. Do not invent anything.`,
      },
    ],
    { maxTokens: 700, temperature: 0.3, timeoutMs: 30_000 }
  );
  return text.trim().slice(0, 6000);
}

/** Title from the first request: the script topic, else the first words of the message. */
export function autoTitle(firstMessage: string, topic: string | null): string {
  const base = (topic || firstMessage).replace(/\s+/g, " ").replace(/[\r\n]+/g, " ").trim();
  const words = base.split(" ").slice(0, 8).join(" ");
  const clipped = words.length > 60 ? `${words.slice(0, 57)}...` : words;
  return clipped ? clipped.charAt(0).toUpperCase() + clipped.slice(1) : "New chat";
}
