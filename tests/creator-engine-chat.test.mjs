import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { readEngineSource } from "./_engine-source.mjs";

/**
 * Phase 2: Creator Engine chat system (memory, intent, hints, durations, sidebar, niche switch, limits, typing,
 * message identity). Pure logic is imported and run; UI and routes are checked in their source.
 */
const read = (f) => fs.readFileSync(f, "utf8");
const C = await import("../src/lib/chat/config.ts");
const I = await import("../src/lib/chat/intent.ts");
const P = await import("../src/lib/chat/plan.ts");
const K = await import("../src/lib/chat/client.ts");

test("Creator Engine chat (Phase 2)", async (t) => {
  await t.test("1. Intent: 10 sample messages (script, chat, unclear) go the right way without guessing", () => {
    const cases = [
      // [message, last reply was a script, expected intent or "ai" when the rules hand over to the AI]
      ["Write a 60 second script about my perfume shop in Buea", false, "script"],
      ["Can you write me a 5 minute script on AI tools for students", false, "script"],
      ["Make a 15 min script explaining how to start a YouTube channel", false, "script"],
      ["make it shorter", true, "script"],
      ["hi", false, "chat"],
      ["thanks!", false, "chat"],
      ["write a script", false, "clarify"],
      ["tech", false, "clarify"],
      ["give me 5 hook ideas for a script about phones", false, "ai"], // ideas, not a script: the AI decides
      ["I sell shoes in Douala", false, "ai"], // could be either: the AI decides (and asks when unsure)
    ];
    for (const [msg, last, want] of cases) {
      const r = I.classifyByRules(msg, last);
      if (want === "ai") assert.equal(r, null, `${msg} -> handed to the AI`);
      else assert.equal(r?.intent, want, msg);
    }
    assert.equal(I.classifyByRules("make it shorter", true).revision, true);
    assert.equal(I.classifyByRules("Write a 60 second script about my perfume shop in Buea", false).topic, "my perfume shop in Buea");
    assert.equal(I.classifyByRules("Make a 15 min script explaining how to start a YouTube channel", false).durationSeconds, 900);
    // AI answers are validated; a broken answer falls back to asking
    assert.equal(I.fromAiJson({ intent: "nonsense" }, "x"), null);
    assert.equal(I.fallbackIntent("anything").intent, "clarify");
    assert.match(I.INTENT_SYSTEM, /When unsure between script and anything else, choose "clarify"/);
  });

  await t.test("2. Durations: any length from 15 s to 30 min, typed in seconds or minutes", () => {
    assert.equal(C.parseDurationInput("45"), 45);
    assert.equal(C.parseDurationInput("90s"), 90);
    assert.equal(C.parseDurationInput("3m"), 180);
    assert.equal(C.parseDurationInput("1:30"), 90);
    assert.equal(C.parseDurationInput("15 min"), 900);
    assert.equal(C.parseDurationInput("1.5 minutes"), 90);
    assert.equal(C.parseDurationInput("abc"), null);
    assert.equal(C.durationFromText("a 5 minute script please"), 300);
    assert.equal(C.clampDuration(5), 15);
    assert.equal(C.clampDuration(99999), 1800);
    assert.equal(C.DURATION.maxSeconds, 1800, "the old 180 s cap is gone");
    // Presets are unique (the "120s twice" bug) and labelled once each
    const labels = C.DURATION.presets.map(C.formatDuration);
    assert.equal(new Set(labels).size, labels.length);
    assert.deepEqual(labels, ["30s", "1 min", "1m 30s", "2 min", "5 min"]);
  });

  await t.test("3. Word count follows the requested length (140 to 160 words a minute)", () => {
    assert.deepEqual(C.wordBudget(300), { target: 750, min: 700, max: 800 });
    assert.deepEqual(C.wordBudget(900), { target: 2250, min: 2100, max: 2400 });
    assert.equal(C.runtimeSeconds(750), 300);
    assert.equal(C.spokenWordCount("[0:00 - 0:03] Hook: one two three\n\n[0:03 - 0:10] Body: four five"), 5);
    const gem = read("src/lib/scripts/gemini.ts");
    assert.match(gem, /between \$\{wordMin\} and \$\{wordLimit\} words/, "one-pass writer targets the 140-160 range");
    assert.match(gem, /chatContext\?: string;/, "one-pass writer accepts the conversation and profile");
  });

  await t.test("4. Long scripts (5 and 15 minutes) are planned in sections whose timing adds up exactly", () => {
    for (const duration of [300, 900]) {
      const plan = P.normalizePlan([], duration); // even with no AI outline (fallback plan)
      assert.equal(plan.reduce((a, s) => a + s.seconds, 0), duration);
      assert.ok(plan[0].seconds <= 20, "short hook");
      assert.match(plan[plan.length - 1].name, /Call to Action/);
      const marks = P.sectionMarks(plan);
      assert.match(marks[0], /^\[0:00 - 0:\d\d\] Hook:$/);
      assert.ok(marks[marks.length - 1].includes(`- ${C.clock(duration)}]`), marks[marks.length - 1]);
    }
    const scaled = P.normalizePlan(
      [
        { name: "Hook", purpose: "x", seconds: 60 },
        { name: "A", purpose: "x", seconds: 100 },
        { name: "B", purpose: "x", seconds: 100 },
        { name: "Closing Call to Action", purpose: "x", seconds: 40 },
      ],
      900
    );
    assert.equal(scaled.reduce((a, s) => a + s.seconds, 0), 900);
    assert.ok(scaled[0].seconds <= 20);
    const lf = read("src/lib/chat/longform.ts");
    assert.match(lf, /Rewrite it with about \$\{budget\.target\} words/, "a section far off its word budget is rewritten (up to 3 drafts, closest kept)");
    assert.match(lf, /export function compactRules/, "long scripts send a compact rulebook (per-minute token limit)");
    const route = read("src/app/api/chats/[id]/messages/route.ts");
    assert.match(route, /if \(duration <= DURATION\.onePassMaxSeconds\)/, "short scripts keep the original writer");
    assert.match(route, /writeLongScript\(/);
  });

  await t.test("5. Conversation memory: every reply is built from the earlier messages in that chat", () => {
    const route = read("src/app/api/chats/[id]/messages/route.ts");
    assert.match(route, /const turns = historyTurns\(\[\.\.\.history, latest\], chat\.seed_summary\);/);
    assert.match(route, /chatSystemPrompt\(profileText, niche\.name\), turns/);
    assert.match(route, /THE CONVERSATION SO FAR/);
    assert.match(route, /REVISION: rewrite the previous script/);
    const engine = read("src/lib/chat/engine.ts");
    assert.match(engine, /Since you chose \$\{nicheName\}/, "replies reflect the user's niche and profile");
    assert.match(engine, /Do NOT write a full timed script here/, "conversation replies stay brief, no script format");
  });

  await t.test("6. After every script: a short 'How to bring it to life' hint", () => {
    const route = read("src/app/api/chats/[id]/messages/route.ts");
    assert.match(route, /const hint = await bringToLifeHint\(/);
    assert.match(read("src/lib/chat/engine.ts"), /Write exactly 2 or 3 lines/);
    assert.match(read("src/components/engine/ScriptMessage.tsx"), /How to bring it to life/);
  });

  await t.test("7. Chat limit: 40 messages or a token budget, warning at 80%, summary hand-over", () => {
    assert.equal(C.CHAT_LIMITS.maxMessages, 40);
    assert.equal(C.chatLimitState({ messages: 31, tokens: 0 }), "ok");
    assert.equal(C.chatLimitState({ messages: 32, tokens: 0 }), "warn");
    assert.equal(C.chatLimitState({ messages: 40, tokens: 0 }), "full");
    assert.equal(C.chatLimitState({ messages: 2, tokens: C.CHAT_LIMITS.maxTokens }), "full");
    const cont = read("src/app/api/chats/[id]/continue/route.ts");
    assert.match(cont, /summarizeChat\(/);
    assert.match(cont, /seed_summary: summary/);
    assert.match(cont, /parent_chat_id: id/);
    assert.match(read("src/lib/chat/engine.ts"), /Goals:[\s\S]*Decisions:[\s\S]*Scripts written:[\s\S]*Preferences:/);
    const ui = readEngineSource();
    assert.match(ui, /This chat is complete\./);
    assert.match(ui, /Continue in new chat/);
    assert.match(read("src/app/api/chats/[id]/messages/route.ts"), /code: "CHAT_FULL"/, "a full chat refuses new messages on the server");
  });

  await t.test("8. Sidebar, niche switcher and per-niche history", () => {
    const ui = readEngineSource();
    assert.match(ui, /Your niche/);
    assert.match(ui, /New chat/);
    assert.match(ui, /Rename/);
    assert.match(ui, /Delete this chat\?/);
    assert.match(ui, /translate-x-0" : "-translate-x-full"/, "mobile slide-in drawer");
    assert.match(ui, /Where should it switch\?/);
    assert.match(ui, /Add (\{chosen\.name\}|\{niche\}) to my niches/);
    assert.match(read("src/app/api/chats/route.ts"), /\.eq\("niche_id", niche\)/, "each niche keeps its own chats");
    assert.match(read("src/app/api/my-niches/route.ts"), /isLiveNiche\(niche\)/);
    // No default niche: the Creators page follows the user's remembered or first saved niche
    // Redesign Phase 1: the feed remembers the niche on screen; /niches opens on the remembered niche
    assert.ok(read("src/components/feed/NicheFeed.tsx").includes("if (savedLoaded && isSavedNiche) writeActiveNiche(currentNicheId);"));
    assert.ok(read("src/lib/niches/landing.ts").includes("if (remembered && live.includes(remembered)) return remembered;"));
  });

  await t.test("9. Typing: native spellcheck, autocorrect, autocapitalize, suggestions", () => {
    const ui = readEngineSource();
    for (const attr of ["spellCheck", 'autoCorrect="on"', 'autoCapitalize="sentences"', 'autoComplete="on"', "enterKeyHint"]) assert.ok(ui.includes(attr), attr);
    assert.deepEqual(K.matchSuggestions("hook ideas", ["Give me 5 hook ideas for my small business", "Write a script"], 3), ["Give me 5 hook ideas for my small business"]);
    assert.deepEqual(K.matchSuggestions("x", ["anything"]), [], "no suggestions for one letter");
    assert.deepEqual(K.matchSuggestions("hi", ["Give me 5 video ideas for my channel this week"]), [], "\"hi\" never matches the inside of \"this\"");
    assert.deepEqual(K.matchSuggestions("vid", ["Give me 5 video ideas for my channel this week"]), ["Give me 5 video ideas for my channel this week"], "word starts match");
    assert.match(readEngineSource(), /max-h-\[calc\(100vh-5rem\)\]/, "the engine is held to the screen height so the message box stays visible");
  });

  await t.test("10. Message identity: profile photo or initials for the user, logo for CreatorLab, sender labels", () => {
    const ui = readEngineSource();
    assert.match(ui, /<UserAvatar name=\{me\.name\} avatarUrl=\{me\.avatarUrl\} \/> : <AssistantAvatar \/>/);
    assert.match(ui, /\{m\.role === "user" \? (t\()?"You"\)? : "CreatorLab"\}/);
    assert.match(read("src/components/engine/MessageAvatar.tsx"), /export function initialsOf/);
    assert.match(read("src/app/api/me/route.ts"), /avatarUrl: await avatarPromise/);
  });

  await t.test("11. Storage and security: own chats only, additive migration, server-only AI key", () => {
    const sql = read("supabase/migrations/20261203000001_creator_engine_chats.sql");
    assert.match(sql, /create table if not exists public\.chats/);
    assert.match(sql, /create table if not exists public\.chat_messages/);
    assert.match(sql, /using \(auth\.uid\(\) = user_id\)/);
    assert.match(sql, /c\.user_id = auth\.uid\(\)/, "messages can only be added to your own chats");
    assert.match(sql, /add column if not exists chat_id/);
    assert.doesNotMatch(sql, /\bdrop table\b|\bdelete from\b/i, "nothing existing is removed");
    for (const f of ["src/app/api/chats/route.ts", "src/app/api/chats/[id]/route.ts", "src/app/api/chats/[id]/messages/route.ts", "src/app/api/chats/[id]/continue/route.ts"]) {
      assert.match(read(f), /requireRole\("user"\)/, f);
    }
    assert.doesNotMatch(read("src/app/api/scripts/generate/route.ts"), /x-gemini-api-key|body\.api_key/, "the browser can no longer send its own AI key");
    assert.match(read("src/lib/scripts/quota.ts"), /if \(!paymentsEnabled\(\)\)/, "chat scripts use the same daily limit");
  });
});

test("Dropped phone connections do not lose replies", () => {
  const route = fs.readFileSync("src/app/api/chats/[id]/messages/route.ts", "utf8");
  assert.doesNotMatch(route, /request\.signal/, "generation is not tied to the phone's connection");
  assert.match(route, /const work = new AbortController\(\);/);
  assert.match(route, /clientGone = true; \/\/ keep working; the reply is saved below/);
  const page = fs.readFileSync("src/app/(main)/script-generator/page.tsx", "utf8");
  assert.match(page, /const recover = async \(\): Promise<boolean> =>/);
  assert.match(page, /err instanceof TypeError && \(await recover\(\)\)/, "network errors pick up the saved reply");
  assert.match(fs.readFileSync("src/components/layout/Header.tsx", "utf8"), /sticky top-0 z-40 w-full bg-paper">/, "opaque header");
});
