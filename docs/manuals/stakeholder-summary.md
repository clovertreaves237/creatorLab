# CreatorLab: stakeholder summary

Plain-language status for the owner, partners and anyone deciding on CreatorLab. As of 5 December 2026.

## What CreatorLab is

A web app (made for phones first) that helps short-form creators in Cameroon and across Africa grow on TikTok and
YouTube. It shows **outlier videos** (videos that did far better than usual) in three niches, explains **why they
worked**, and helps creators **write their own scripts** with an AI assistant.

## Where we are

| | |
|---|---|
| **Live site** (creator-lab-beta.vercel.app) | **The new version, released 5 December 2026**: everything open and free (up to 20 scripts a day), the AI assistant that remembers, English/French. |
| **Since release** | Fixes from user reports: menus and panels easy to close, videos play inside CreatorLab, "Why this worked" and script drafts reliable again, search stays in the creator's niche. |
| **Progress** | All 6 planned phases built, approved and live. Payments stay paused until the owner decides. |

## What the new version changes, and why

| Change | What users notice | Why |
|---|---|---|
| **Everything open, payments paused** | No prices or locks; every video and feature is free; up to 20 scripts a day | Grow the user base first; payments can return with one switch, nothing was deleted |
| **AI assistant that remembers** | A chat: ask for a script, ideas or advice; "make it shorter", "in French"; any length from 15 seconds to 30 minutes | Creators work in conversation, and need longer YouTube scripts too |
| **Personal** | Profile photo, goals, audience and style; answers and scripts fit the creator | Better, more relevant scripts |
| **Learns safely** | Thumbs up/down; optional "Help improve CreatorLab" | Good scripts (anonymized, approved by the team) guide future scripts; nothing trains an AI |
| **Help and feedback** | Help Center, a short welcome tour, "Send feedback", "Was this helpful?" | Fewer stuck users; the team hears problems and ideas directly and replies |
| **Announcements** | "What's new" messages from the team under the bell and on a What's new page; optional phone notifications | Bring users back to try new features without spamming (only when the team publishes) |
| **English or French** | One tap switches the whole site; French phones open in French; the assistant answers in the chosen language | Most of Cameroon reads French first |
| **New look, like an app** (redesign, 2026-12-29, not live yet) | Pick a niche once, then land on its videos; one card per video with why it worked and a "make my own version" button; a full-screen Watch mode; a bottom tab bar on phones and tablets; Data saver for slow or costly data | Creators in Cameroon mostly use phones on mobile data: the site must feel like an app, stay on what helps them, and cost little data |
| **Comments and sharing** (2026-12-29) | A short discussion under every curated video: each comment says if it is about the Hook, the Structure, an Idea to try or a Question, and the thread filters by it. A Share button sends the video so it opens on CreatorLab, not YouTube | Creators learn from the same example together and stay on the useful part, instead of open-ended chatter and a random feed |
| **Your colours** | Pick an accent colour from a palette (or any colour) next to the theme | Personal look; colours stay readable |

## Decisions taken (by the owner)

1. Pause payments rather than remove them; 20 scripts per user per day while free (the team can change it).
2. Store chats so the assistant can remember; users can delete them; privacy policy updated.
3. Use one database for the live site and the new version, with only additive changes, so the live site keeps working.
4. No fixed default niche: each user's choice decides.
5. Test on phones through a private link before any release.

## Risks and how they are handled

| Risk | Handling |
|---|---|
| AI costs grow without payments | Daily limit per user (admin setting); long scripts written efficiently; monitoring in the admin Learning tab |
| Privacy (chats now stored) | Private per user, deletable, clear policy; improvement only with opt-in, anonymized and reviewed |
| AI service on a free plan may use prompts to improve the provider's products | Check and, if needed, move to a paid Google AI plan before release |
| Two old database updates not applied on the live site | Listed in the project history; the team decides when to apply them |
| Releasing a big change at once | Each phase tested and approved; a release checklist; instant rollback on Vercel |

## What the team can measure from now on

Sign-ups, active users, scripts written (by niche and length), chats, thumbs up/down and copies, average user rating,
why scripts disappoint, which help topics confuse people, and feedback handled. See the
[Analyst guide](analyst-guide.md).

## What is needed from stakeholders

1. All six phases are approved (2026-12-03); next is the release decision.
2. A release date once all phases are approved (push, deploy, then check the live site with the release checklist).
3. A decision on the AI plan (free vs paid) before release.
4. A decision on when to bring payments back, and at what prices.
