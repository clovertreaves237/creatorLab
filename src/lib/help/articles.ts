import { DEFAULT_FAQS, showsOn } from "../faq/shared.ts";
/**
 * Help Center content (Phase 5). Plain data so it is easy to update and to search.
 * Describes CreatorLab as it is now: everything open, no payment, chats with memory. Keep it true: only features
 * that exist. Update this file whenever a feature changes (see docs/manuals/README.md).
 */
export interface HelpArticle {
  id: string;
  category: "start" | "videos" | "engine" | "account";
  title: string;
  summary: string;
  steps?: string[];
  points?: string[];
  link?: { label: string; href: string };
}

export const HELP_CATEGORIES: Record<HelpArticle["category"], string> = {
  start: "Getting started",
  videos: "Outlier videos",
  engine: "Creator Engine",
  account: "Profile, privacy and feedback",
};

export const HELP_ARTICLES: HelpArticle[] = [
  {
    id: "what-is",
    category: "start",
    title: "What CreatorLab is",
    summary:
      "CreatorLab helps short-form creators in Cameroon and across Africa learn what works on TikTok and YouTube, then write their own timed scripts.",
    points: [
      "Study outliers: curated creators and the videos that did far better than their usual numbers, per niche.",
      "Understand why: \"Why this worked\" explains the likely reasons a video performed.",
      "Make your own: the Creator Engine turns your idea into a timed script, ready to film.",
      "Every feature and every video is open to every account.",
    ],
  },
  {
    id: "getting-started",
    category: "start",
    title: "How to start in 5 steps",
    summary: "From sign-up to your first script in about ten minutes.",
    steps: [
      "Pick your niches: Branding & Marketing, Content Creation or Tech News.",
      "Open Creators and watch two or three top videos in your niche.",
      "Tap \"Why this worked\" on one of them to see what made it perform.",
      "Tap the pen icon on that video: the Creator Engine drafts an original idea from it.",
      "Send it, pick a length, and you get a timed script with filming tips.",
    ],
    link: { label: "Choose my niches", href: "/niches" },
  },
  {
    id: "switch-niche",
    category: "start",
    title: "Switching niches",
    summary: "Your niches decide what you see. Pick once, switch in one tap, add or remove any time.",
    points: [
      "You pick a niche once. After that, CreatorLab always opens straight on the videos of the niche you used last.",
      "To switch, tap the niche name at the top of the page (under the header on phones) and choose another of your niches. You can add a new niche from the same list.",
      "\"Change niche\" on the videos page opens the full list: open a niche, add one, or remove one with the X (at least one stays).",
      "Each niche remembers where you were in its videos, so switching back brings you to the same place.",
      "In the Creator Engine, tap the niche name: choose \"Everywhere\" (the videos open on it too) or \"Only here\", and add it to your niches if it is new.",
      "Each niche keeps its own chats. Switching hides the others; switching back brings them back.",
    ],
    link: { label: "Open Niches", href: "/niches" },
  },
  {
    id: "creators",
    category: "videos",
    title: "Finding outlier videos",
    summary: "Curated creators per niche, ranked by how well their videos perform.",
    points: [
      "Choose YouTube or TikTok; more cards load as you scroll.",
      "Tap a video to watch it on the page, with views, likes, comments and the date they were checked.",
      "To go back to the list, tap the X, tap outside the video, press Escape, or use your phone's Back button.",
      "A few creators only allow their video to play on YouTube itself. CreatorLab then says so and offers \"Open on YouTube (new tab)\"; CreatorLab stays open.",
      "Save creators to your favourites with the heart.",
    ],
    link: { label: "Open Creators", href: "/niches" },
  },
  {
    id: "topics",
    category: "videos",
    title: "Topics: what is being published now",
    summary: "Real, recent videos and articles about your niche, with their real dates.",
    points: [
      "Open Topics in the bottom bar (or the menu). Type a topic, or leave the box empty to see your niche's latest.",
      "Choose the period: the last 24 hours, 3, 7, 14 or 30 days. If nothing came out in that period, one tap searches a longer one.",
      "Filter by source: news, blogs, videos or newsletters. See the results newest first, or grouped by source.",
      "Every result is real: YouTube videos, and web articles Google actually found. Each shows its real publish date and opens the original in a new tab.",
      "Tap \"Use in Creator Engine\" to turn a result into a script. Your searches are not saved.",
    ],
    link: { label: "Open Topics", href: "/search" },
  },
  {
    id: "feed-watch",
    category: "videos",
    title: "Feed, Watch mode, Saved and tracks",
    summary: "Two ways to watch, a Saved list, and learning tracks that tell you what to watch next.",
    points: [
      "Feed shows one card per video: the title, the creator, the numbers, tags and, when a curator wrote one, \"Why it's here\".",
      "Watch (the play icon next to Feed) shows one video per screen: swipe up for the next one. Only the video on screen plays. CreatorLab remembers which mode you used.",
      "Tap the bookmark to save a video; the Saved chip at the top shows your saved videos in this niche.",
      "A video you opened shows \"Watched\". When curators group videos into tracks (Hooks, Storytelling, Retention, Offers, Editing), the track chips show how many you watched, and a video's window suggests what is up next in its track.",
      "\"Make my own version\" sends the video to the Creator Engine, which drafts an original idea from it.",
      "Data saver (settings icon at the top, or your phone's own data saver): lighter pictures, and videos only start when you tap them. Use it on slow or expensive mobile data.",
    ],
    link: { label: "Open Creators", href: "/niches" },
  },
  {
    id: "why-this-worked",
    category: "videos",
    title: "\"Why this worked\"",
    summary: "A short breakdown of the likely reasons a video performed, with ideas you can use.",
    points: [
      "It reads the video and its public numbers. It is an interpretation, labelled as such, not a guarantee.",
      "Use it to spot the hook, the structure and the payoff, then do your own version.",
    ],
  },
  {
    id: "pen-icon",
    category: "videos",
    title: "The pen icon",
    summary: "Turns any video into an original idea for you in the Creator Engine.",
    points: [
      "It drafts a new idea in your niche, inspired by what worked. It never copies the video.",
      "Edit the draft, pick a length and send it to get your script.",
    ],
  },
  {
    id: "comments-sharing",
    category: "videos",
    title: "Comments and sharing",
    summary: "Talk about a video with creators in your niche, and send a video to a friend so it opens on CreatorLab.",
    points: [
      "Every video card shows how many comments it has. Tap the speech bubble to open the video at its discussion.",
      "Each comment says what it is about: Hook, Structure, Idea I'll try or Question. Tap a tag above the thread to see only those comments.",
      "Comments are short (500 characters), text only, with no links, so the thread stays about the video.",
      "To post, the video's niche must be one of your niches. Everyone signed in can read.",
      "Reply under a comment (one level), edit your own comment (it then shows \"edited\") or delete it any time. Report a comment that is off topic, spam or rude; the CreatorLab team checks reports and can hide comments.",
      "Tap Share on a card or in the video window. On a phone your share menu opens (WhatsApp, Telegram, SMS...); on a computer choose Share on WhatsApp or Copy link. The link opens that exact video on CreatorLab, even for friends without an account, and shows its title and picture in the chat.",
    ],
    link: { label: "Open Creators", href: "/niches" },
  },
  {
    id: "creator-engine",
    category: "engine",
    title: "Writing scripts in the Creator Engine",
    summary: "A chat that writes timed scripts, gives ideas and answers questions, tailored to your niche and profile.",
    points: [
      "Ask for a script (\"Write a 60 second script about my shoe shop in Douala\") and you get a timed script plus a \"How to bring it to life\" box.",
      "Ask a question or for ideas and you get a short answer. If your message is unclear, it asks you one question first.",
      "Build on what came before: \"make it shorter\", \"new hook\", \"more casual\", \"in French\".",
      "Copy, edit, download as .txt, ask for a background sound, and rate each script with thumbs up or down.",
    ],
    link: { label: "Open the Creator Engine", href: "/script-generator" },
  },
  {
    id: "lengths",
    category: "engine",
    title: "Script length",
    summary: "Any length from 15 seconds to 30 minutes.",
    points: [
      "Tap a preset (30s, 1 min, 1m 30s, 2 min, 5 min) or type your own: 45, 3m, 1:30 or 15 min all work. On phones, tap \"Length\".",
      "You can also write the length in your message (\"a 5 minute script\").",
      "Scripts aim for about 150 spoken words a minute. Long scripts are written section by section, so a 15-minute script takes a minute or two.",
    ],
  },
  {
    id: "chats",
    category: "engine",
    title: "Chats and chat length",
    summary: "Every chat is saved and remembers everything said in it.",
    points: [
      "Your chats are in the list on the left (on phones, tap the menu button in the Creator Engine). Rename or delete one with ⋯.",
      "A chat holds up to 40 messages. Near the end you see a warning; when it is full, CreatorLab writes a short summary and opens a new chat with it, so you continue without repeating yourself.",
      "If your connection drops while a script is written, it is still saved: CreatorLab picks it up when you are back.",
    ],
  },
  {
    id: "limits",
    category: "engine",
    title: "Daily script limit",
    summary: "Each account can write up to 20 scripts a day, to keep the service fast for everyone.",
    points: [
      "The count resets at midnight UTC (1:00 in Cameroon).",
      "Questions, ideas and advice in the chat do not count; only written scripts do.",
      "If you reach the limit, your message stays in the box and a note tells you when you can write again.",
    ],
  },
  {
    id: "profile",
    category: "account",
    title: "Your profile and personalization",
    summary: "Your photo, name and the details that make replies fit you.",
    points: [
      "Add a photo (drag and zoom to fit the circle), a cover picture and a short bio.",
      "In Settings, \"Your personalization\": who you are, where you post, goals, audience, content style, language and city. The Creator Engine uses it on every message.",
      "Everything is optional; clear it any time.",
    ],
    link: { label: "Open my profile", href: "/profile?tab=settings" },
  },
  {
    id: "whats-new",
    category: "account",
    title: "What's new and notifications",
    summary: "The team announces new features under the bell and on the What's new page.",
    points: [
      "When something new arrives, you get a notification under the bell with a link to try it.",
      "All announcements are on the What's new page (menu, or the footer).",
      "Optional: phone notifications for announcements only. Switch them on in What's new or Profile > Settings. On iPhone, first add CreatorLab to your Home Screen (Share, Add to Home Screen).",
    ],
    link: { label: "Open What's new", href: "/whats-new" },
  },
  {
    id: "language",
    category: "account",
    title: "English or French",
    summary: "Use CreatorLab in English or French, and get replies in your language.",
    points: [
      "Tap EN / FR at the top (on phones: menu, then Language). The whole site switches at once and remembers your choice on this device.",
      "On your first visit, CreatorLab follows your phone's language.",
      "The Creator Engine replies and writes scripts in the site language, unless you write to it in another language or ask for one.",
      "Announcements are shown as the team wrote them.",
    ],
  },
  {
    id: "themes",
    category: "account",
    title: "Themes and colours",
    summary: "Change how CreatorLab looks: a theme and your own accent colour.",
    points: [
      "Tap the settings icon (sliders) at the top: choose Sketchbook, Studio Clay or Signal Grid.",
      "Under Accent colour, pick a colour you like, or tap + to choose any colour. Colours that would be hard to read are darkened a little.",
      "Choose Theme to go back to the theme's own colour. Signed in, your choice follows you to other devices.",
    ],
  },
  {
    id: "privacy",
    category: "account",
    title: "Privacy in short",
    summary: "Your chats and scripts are private to you.",
    points: [
      "You never connect your social accounts.",
      "Delete any chat in the Creator Engine, and any script in Profile > Script History.",
      "Nothing you write trains an AI. \"Help improve CreatorLab\" (off unless you turn it on) lets scripts you rate good become anonymized examples, after an admin approves them.",
      "Ask to delete your account in Account Settings; it is removed within 90 days.",
    ],
    link: { label: "Read the Privacy Policy", href: "/privacy" },
  },
  {
    id: "feedback",
    category: "account",
    title: "Sending feedback",
    summary: "Tell us what is broken, what you would like, or what works.",
    points: [
      "Use \"Send feedback\" in the menu or on this page. Pick the kind, add a rating if you like, and write a few words.",
      "We attach the page you were on and whether you use a phone, so we can fix things faster.",
      "Replies from the team arrive under the bell and in \"Your feedback\" on this page.",
    ],
  },
];

export interface HelpFaq {
  id: string;
  q: string;
  a: string;
}

/** The Help Center FAQ is managed in the admin portal (faqs table); this is the built-in copy, used by tests and as a fallback. */
export const HELP_FAQS: HelpFaq[] = DEFAULT_FAQS.filter((f) => showsOn(f, "help")).map((f) => ({ id: `faq-${f.slug}`, q: f.question, a: f.answer }));

/** Where to start, from the user's goals (onboarding / personalization values). */
export function startSuggestions(
  goals: string[],
  nicheName: string | null,
  t: (text: string, vars?: Record<string, string>) => string = (text, vars) => text.replace(/\{(\w+)\}/g, (m, k) => vars?.[k] ?? m)
): Array<{ title: string; body: string; href: string }> {
  const niche = nicheName || t("your niche");
  const v = { niche };
  const byGoal: Record<string, { title: string; body: string; href: string }> = {
    followers: { title: t("Grow your followers"), body: t("Watch the top 3 creators in {niche}, open \"Why this worked\", then ask the Creator Engine for 5 hook ideas.", v), href: "/niches" },
    customers: { title: t("Get more customers"), body: t("Ask the Creator Engine for a 30 second script that sells your product to people in your city, with a WhatsApp call to action."), href: "/script-generator" },
    brand: { title: t("Build your personal brand"), body: t("Ask for a 60 second \"my story\" script, then a series of 3 videos that show what you stand for."), href: "/script-generator" },
    scripting: { title: t("Write better scripts"), body: t("Open \"Why this worked\" on 3 videos in {niche}, then use the pen icon to write your own version of one.", v), href: "/niches" },
    monetize: { title: t("Make money from content"), body: t("Ask the Creator Engine how creators in {niche} make money, then for a script that presents your offer.", v), href: "/script-generator" },
  };
  const picks = goals.map((g) => byGoal[g]).filter(Boolean);
  if (picks.length) return picks.slice(0, 3);
  return [
    { title: t("Start with the outliers"), body: t("Open Creators in {niche} and watch two top videos.", v), href: "/niches" },
    { title: t("Write your first script"), body: t("Use the pen icon on a video you like, or describe your idea in the Creator Engine."), href: "/script-generator" },
  ];
}
