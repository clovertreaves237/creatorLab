# Release checklist

Run on a **phone** (or a 375 px wide browser) through the preview tunnel before asking for approval, and on the live
site right after a deploy. Check each theme (Sketchbook, Studio Clay, Signal Grid) for new pages.

## Before testing (and before asking anyone else to test)
- [ ] The yellow **Test · <version>** label shows next to the logo, and its version matches the latest commit
- [ ] Testers got the plain test address (no `?chat=`) and know to sign in with email and password
      (or the tunnel address is in Supabase's Redirect URLs, then Google works too)

## Accounts to use
- A **brand-new** account (sign up during the test).
- A normal existing user, a curator, an admin. Do not write passwords in this file.

## Automated
- [ ] `npx tsc --noEmit` passes
- [ ] `npm test` (only the known failures listed in `developer-setup.md`)
- [ ] `npm run build` passes

## Phase 1: open content, payments paused
- [ ] Signed out home page: no pricing section; footer has no "Pricing"
- [ ] Menu: no Subscribe, no Plan & Billing, no plan badge
- [ ] Creators, every live niche, YouTube and TikTok: every card open, nothing locked (new account too)
- [ ] "Why this worked" works on a card that is not #1 (an hour-long video too, e.g. Hormozi "Millionaire In 2024")
- [ ] Video window: X visible on a 360 px phone with a long title; tap outside, Escape and the phone's Back button close it and return to the list; Back with "Why this worked" open closes only that window
- [ ] A channel that blocks other sites (`VBoRLJimVzc`): CreatorLab notice + "Open on YouTube (new tab)", CreatorLab stays open; other videos play on the page (inline on iPhone)
- [ ] Creator Engine search icon: results belong to the current niche (try a long request like "Write a 60 second script on how I grow on TikTok")
- [ ] Admin → Overview: "Server database key: working" and "Phone notifications: set up"
- [ ] Bell: open a notification → the badge drops at once; Mark all read in Profile → the bell clears
- [ ] Phone notifications: switch on in What's new (Android/desktop; iPhone from the Home Screen app), publish a test announcement with "also send as a phone notification", tap it → What's new opens
- [ ] Pen icon on a card that is not #1 opens the Creator Engine with a draft
- [ ] Creator Engine: no plan line or Subscribe banner; several scripts in a row work
- [ ] `/billing` lands on Niches
- [ ] Profile recommendations: no "locked on the free plan"
- [ ] Terms: "Usage limits", no Fapshi. Privacy: no Fapshi
- [ ] Admin → Settings: "Payments paused" note; the limit field saves
- [ ] Limit set to 1 → a non-admin's 2nd script shows the limit message in the chat, text kept → set back to 20

## Always (regression)
- [ ] Sign up, confirm email, onboarding, pick niches
- [ ] Sign in with email; sign in with Google (live site)
- [ ] Creators load fast and scroll loads more cards; video plays on the page
- [ ] Topic Search returns results and "Use in Creator Engine" works
- [ ] A 60-second script streams, copies and downloads
- [ ] Admin portal opens only for admins (others get 404)
- [ ] Curator can add a creator and a video
- [ ] Notifications bell shows and marks read
- [ ] No horizontal scrolling at phone width; buttons at least 44 px tall

## Phase 2: Creator Engine chat
Before testing: apply `supabase/migrations/20261203000001_creator_engine_chats.sql` (CHECK row all `true`).
- [ ] Sidebar (desktop) / drawer from the menu button (phone): niche at the top, New chat under it
- [ ] "hi" gets a short friendly reply; "How do I grow on TikTok?" gets brief advice, no timed script
- [ ] "write a script" asks one question; answering it writes the script
- [ ] "Write a 60 second script about <your business>" writes a timed script + "How to bring it to life" (2-3 lines)
- [ ] "make it shorter" then "in French" revise the same script (memory)
- [ ] Length presets show 30s, 1 min, 1m 30s, 2 min, 5 min once each; custom "3m" and "1:30" work
- [ ] A 5 min script: about 700-800 words, runtime about 5 min, timing marks end at 5:00
- [ ] A 15 min script: about 2,100-2,400 words, marks end at 15:00 (takes about 1 to 2 minutes)
- [ ] Rename a chat, delete a chat (confirm), reopen an old chat and continue it
- [ ] Switch niche with chats: "Only here" and "Everywhere" (Creators page then opens on it); switch back: chats return
- [ ] Switch to a niche with no chats: empty state with starters; "Add to my niches" adds it
- [ ] Warning near 32 messages; at 40 (or a very long chat): "This chat is complete." -> Continue in new chat; the new
      chat shows "Continued from your previous chat" and remembers the context
- [ ] Phone keyboard: suggestion bar, autocorrect and capitals work; Enter makes a new line; Send button sends
- [ ] Your photo (or initials) next to your messages, the logo next to replies, labels "You" / "CreatorLab"
- [ ] Pen icon on a card still drafts into the box; web sources add to the message; Stop keeps the partial text

## Phase 3: profile and personalization
Before testing: apply `supabase/migrations/20261204000001_profile_personalization.sql` (CHECK row all `true`).
- [ ] Profile -> camera on the photo -> pick a photo: the crop window opens; drag, zoom, Save photo
- [ ] A file over 5 MB or a GIF/HEIC is refused with a clear message
- [ ] The new photo shows at once in the navbar (desktop and phone) and next to your Creator Engine messages
- [ ] Remove photo: initials come back everywhere
- [ ] Profile -> Settings -> Your personalization: change goals, audience and style, Save
- [ ] In the Creator Engine, ask "what should I post this week?": the answer reflects the new audience/style
- [ ] Clear my personalization (confirm): fields empty; you are NOT sent back to onboarding
- [ ] Edit Profile -> change display name: navbar updates without reloading

## Phase 4: saved scripts and learning
Before testing: apply `supabase/migrations/20261205000001_learning_loop.sql`.
- [ ] Every script shows thumbs up / thumbs down; tapping again removes the choice
- [ ] Profile -> Settings -> "Help improve CreatorLab" is OFF for a new account; turning it on and off saves
- [ ] With it ON: thumbs up a script that contains your name and a phone number; admin -> Learning -> Collect now:
      the script appears under "Waiting for review" with [NAME] and [PHONE]
- [ ] Approve it; in the same niche ask for a script: it still writes a new script (examples are style only)
- [ ] Turn the setting OFF: the example disappears from Learning (also from Approved)
- [ ] Download .jsonl opens a file with one example per line and no account details
- [ ] Learning tab numbers (scripts, chats, thumbs, opted in) look right
- [ ] Profile -> Script History: view and delete a script; Creator Engine sidebar: delete a chat

## Phase 5: Help Center, tour, feedback
Before testing: apply `supabase/migrations/20261206000001_help_feedback.sql`.
- [ ] Main menu shows Help (desktop and phone); footer shows Help Center; /help opens signed out too
- [ ] Signed in: "Where to start in <niche>" shows suggestions that match your goals
- [ ] Search "length" shows the Script length topic; a word with no match offers "Ask us instead"
- [ ] Was this helpful? yes / no on a topic; no offers "Ask us what was missing"
- [ ] A NEW account sees the 5-card tour once after setup; Skip and Start creating both stop it coming back;
      Help -> Take the tour replays it
- [ ] Send feedback (menu and Help): kinds, 1-5 rating, message; "Thank you!" appears
- [ ] Thumbs-down on a script shows "What went wrong?"; choose reasons, Send
- [ ] Admin -> Feedback: the feedback is listed with page and device; reply + "Reply and resolve";
      the user gets a bell notification and sees the reply under Help -> Your feedback
- [ ] Nothing overlaps at 360 px: feedback window, tour, Help page

## AI address and models
Before testing: apply `supabase/migrations/20261210000001_ai_settings.sql`.
- [ ] Admin > AI model & key shows the address and the three models, marked "(default)"
- [ ] Test connection: every model answers; the model list fills in
- [ ] Change the backup model to another listed model, Test and save: saved; the Creator Engine still answers
- [ ] Type a model name that does not exist, Test and save: "Not saved", nothing changes
- [ ] A normal admin cannot edit the address; the super admin can (and sees the key warning)
- [ ] Reset to defaults; the Audit Log Viewer shows ai_settings_changed / ai_settings_reset

## Managed FAQ
Before testing: apply `supabase/migrations/20261209000001_faqs.sql`.
- [ ] Landing page FAQ lists the starting answers and "Answers checked by the CreatorLab team on <date>"; in French it
      shows the French answers
- [ ] Admin > FAQ: edit an answer, Save: the landing page shows the new text within a minute (cache 60 s)
- [ ] Add a question for "Help Center only": it shows in Help, not on the landing page
- [ ] Hide one: it disappears from the site; Show brings it back; Move up/down changes the order
- [ ] "Still true" updates "Checked today"; the Audit Log Viewer shows faq_updated
- [ ] Before every release: read every answer against the release notes and fix what changed

## Language switch (English / French)
- [ ] Header EN / FR (phones: menu > Language): the page switches at once; reload keeps it
- [ ] A phone set to French opens the site in French on the first visit; a phone set to English opens it in English
- [ ] In French: landing, sign in / up, Niches, Creators, video windows, Creator Engine, Profile (every tab), Help,
      What's new; nothing overlaps at 360 px (French is longer)
- [ ] Creator Engine in French: ask for ideas, then a 1 minute script: both come back in French; write in English
      and the reply is in English
- [ ] Notifications: "Welcome to CreatorLab" shows in French; an admin announcement shows as written
- [ ] Privacy / Terms show the French notice

## Phase 6: announcements, phone notifications, accent colours
Before testing: apply `supabase/migrations/20261207000001_announcements_push.sql`.
- [ ] Admin -> Announcements: fill title, description, link `/script-generator`; the preview matches; Publish -> confirm
- [ ] A second account gets "New: <title>" under the bell; tapping it opens the link; it shows as read
- [ ] /whats-new (menu "What's new") lists it; unread dot before opening, gone after
- [ ] Admin history shows reach and read count going up
- [ ] Android or desktop Chrome: What's new -> Turn on for this device -> allow; publish with "Also send as a phone
      notification": the phone shows it; tapping opens the link
- [ ] iPhone: the switch explains Add to Home Screen; after adding and opening from the Home Screen, it can be turned on
- [ ] Nothing is sent without pressing Publish (no notification after a deploy or a GitHub push)
- [ ] Settings icon -> Accent colour: each swatch changes links, focus rings, active tabs and "Lab" at once; "Theme"
      returns to the theme's colour; "+" with a bright yellow is darkened and says so; reload keeps the colour; another
      device signed in gets it
- [ ] Every theme still looks right with each accent; nothing overlaps at 360 px (settings panel scrolls on phones)

## Video comments and sharing (2026-12-29)
Before testing: apply `supabase/migrations/20261211000001_video_comments.sql` (the last SELECT shows four `true`).
- [ ] Creators card: speech bubble with a count and a Share icon next to "Why this worked"; nothing overflows at 360 px
- [ ] Speech bubble opens the video window scrolled to "Discussion"
- [ ] Post needs a tag (Hook, Structure, Idea I'll try, Question); empty text, over 500 characters and a link are refused with a clear message
- [ ] A posted comment appears at the top; the card count goes up after closing; the tag filter shows only that tag
- [ ] An account that did not save the video's niche can read but sees "Add <niche> to your niches to join this discussion"
- [ ] Delete own comment (asks first); Report someone else's (pick a reason; shows "Reported. Thank you."); own comments have no Report
- [ ] Curator account: Hide / Show again on any comment in the window; the author still sees it marked hidden; others do not
- [ ] Admin -> Comments: Reported (most reported first, with reasons), Hidden, Latest; Hide with a reason, Show again, Delete; Audit log has comment_hidden / comment_shown
- [ ] Share on a phone opens the share menu (WhatsApp...); on a computer "Link copied"; the link opens the same video on CreatorLab, also for an account with other niches and after signing in; closing removes `video=` from the address
- [ ] French: every new label is French after switching language; all three themes look right

## Redesign Phase 1: niche flow
- [ ] New account: after the setup questions the feed of the chosen niche opens (no picker in between)
- [ ] Signed in: `/`, `/niches` and sign-in open the niche used last; the picker never shows by itself
- [ ] Header pill (under the header on phones): lists my niches; choosing one opens its feed with "Now viewing ..."; another live niche can be added; X, outside, Escape and swipe close it
- [ ] "Change niche": picker with my niches marked; open / add / remove (the last niche cannot be removed)
- [ ] An old link `/creators?niche=tech-news` (niche not saved) opens Tech News with "Add to my niches"; adding works
- [ ] Scroll down a niche, switch to another, switch back: same place
- [ ] Shared video links still open the video; all three themes; no sideways scroll at 320 px

## Redesign Phase 2: the feed
Before testing: apply `supabase/migrations/20261212000001_learning_layer_saved_watched.sql` (four `true`).
- [ ] Cards: thumbnail, title, creator (followers with check date), numbers like 4.1M, tags +N, actions in one row, "Make my own version"; nothing cut or past the edge at 320 px
- [ ] No niche title on phones; title + "Change niche" from tablet width
- [ ] Chips: YouTube / TikTok counts, Saved (after migration), track chips only when curators set tracks; Best / 30 days
- [ ] Save a video: toast, Saved chip lists it, reload keeps it; opening a video marks it Watched
- [ ] Curator: video form has "Why it's here" and "Learning track"; after saving, the card shows the note and the track chip appears; Up next in this track in the video window
- [ ] Curator "..." menu: Edit opens the form; Delete asks first
- [ ] Watch: one video per screen, swipe / arrow keys, only one plays, rail buttons work, comments open in a sheet, X / Escape / Back close; the mode is remembered
- [ ] Data saver on (phone): Watch mode waits for a tap
- [ ] New account setup screen: new styles, finishes into the feed

## Redesign Phase 3: linking, sharing, commenting
Before testing: apply `supabase/migrations/20261213000001_comment_replies_edits.sql` (three `true`).
- [ ] **TikTok on a real phone and a real computer:** a TikTok video plays in the video window, in Watch mode and on a shared page (muted at first; the speaker turns sound on); if TikTok shows its app screen, "Not playing? Open on TikTok" works
- [ ] Share on a phone opens the share menu; on a computer: Share on WhatsApp, Copy link ("Link copied"), More options
- [ ] Paste a shared link in WhatsApp: the preview shows the title and the picture
- [ ] Open a shared link in a private window: the video plays, the sign-up box shows; after sign-up and setup the same video opens
- [ ] Signed in, open a shared link: the video window opens in the feed; closing it leaves `/niches/<niche>`
- [ ] Comment button on a card: bottom sheet on a phone (swipe down closes), side panel on a computer
- [ ] Reply under a comment (no reply under a reply), edit own (shows "edited"), delete, report; the same text twice is refused
- [ ] Another account's new comment appears within about 20 seconds without reloading

## Redesign Phase 4: layout, speed, devices
- [ ] `npm run check:layout` passes; `npm run check:speed` numbers recorded in CHANGES.md
- [ ] Tablet / unfolded Fold: 2 columns; laptop: side panel with niche, Saved and track progress
- [ ] Settings -> Data saver on: thumbnails lighter, Watch mode and the video window wait for a tap
- [ ] No jump of the footer or the niche row while a page loads

## Owner review and Phase 5
- [ ] Phones and tablets (below 1024px): compact header, bottom tab bar (Videos, Topics, Creator Engine, Profile); not on the landing page, sign-in, a public shared video or in the Creator Engine chat
- [ ] Feed: no side panel, no period switch, one niche switcher at the far right above Feed / Watch
- [ ] `npm run check:panels` (header panels) passes
- [ ] Screenshots in `docs/screenshots/` show no real name or email
- [ ] After release: publish the What's new draft (`docs/whats-new-redesign-draft.md`) from the admin portal
