# Incident and support playbook

First step for any incident: check whether it affects everyone (outage) or one user (support).
Look at Vercel → Project → Logs for the time of the report. Server logs never contain secrets.

## Outages
| Symptom | Likely cause | What to do |
|---|---|---|
| Scripts fail for everyone, "try again" errors | Gemini overloaded (503/429) or the key's quota is used up | Admin portal → Gemini API & Quotas. The engine already retries on a backup model. If the quota is gone, wait for the reset or raise the quota in Google AI Studio. Lower the daily script limit if usage spikes. |
| "We couldn't load the creators" for everyone | Supabase down, or service key missing on Vercel | Check status.supabase.com. Logs show `[outliers] service read failed`; the page falls back to the user's own access. |
| Nobody can sign in | Supabase Auth issue or wrong redirect URLs | Supabase → Authentication → URL Configuration: Site URL = live site. |
| Admin portal shows 404 for admins | `ADMIN_PORTAL_PATH` missing or changed on Vercel | Logs line `[admin-portal] path configured: …` shows whether it is set (never the value). Set it and redeploy. |
| Thumbnails or avatars missing | Storage bucket or policy | Check buckets `thumbnails` and `profile-media` exist (migrations 2 and 4). |
| Whole site down | Bad deploy | Vercel → Deployments → promote the previous good one. |

## Support requests
| Request | Answer / action |
|---|---|
| "I see the old version" / "nothing changed" (testers) | They are on the live site, not the test link: there is no yellow "Test" label next to the logo. Usually after Google sign-in or an email link. Type the test address again and sign in with email and password; or add the tunnel address to Supabase Redirect URLs. |
| After signing in, the phone shows "localhost" / "can't connect" | Fixed in `f52c4dd` (sign-in return used the server's own address behind the tunnel). If it ever returns: check `src/app/(auth)/callback/route.ts` builds redirects with `requestBaseUrl`, not `request.url`. Sign in again from the test address. |
| "I can't write more scripts" | Daily limit (default 20, resets 00:00 UTC). Raise it in Admin → Settings if needed. |
| "I didn't get the confirmation email" | Check spam; sign in again to resend. Check Supabase Auth email logs. |
| "A niche is missing" | Only live niches can be picked; others say Coming soon. |
| "A video doesn't play" | CreatorLab now says why. "Only lets this video play on YouTube itself": the channel switched off playback on other sites (cannot be bypassed); the user can press "Open on YouTube (new tab)". Ask a curator to replace the video with one that plays on the site. "No longer available": removed or private, ask a curator to remove it. |
| "I can't get out of a video" | X at the top right (always visible since 2026-12-05), tap outside, Escape, or the phone's Back button. If one of these fails, note the phone and browser. |
| "Why this worked" / pen icon: "could not be analysed" / "could not be drafted" | Usually the AI model: a model that does not answer is skipped after 14 s and the others are tried. If it keeps failing: Admin → AI model & key → Test connection; pick a model that answers as the "Why this worked" model (e.g. `gemini-3.5-flash-lite`), Test and save. "This video is not in CreatorLab": the server database key, see Admin → Overview. |
| "Phone notifications are not switched on for CreatorLab yet" / announcements never reach phones | Push keys missing on the server. Admin → Overview names the missing variables; add them in Vercel (Production), Redeploy. Users then switch them on in What's new or Profile (iPhone: Home Screen app first). |
| "The bell still shows a number after I read it" | Fixed 2026-12-05: every read updates the badge at once. If it returns: pull to refresh; check `/api/notifications` answers. |
| "Search results are random" | Since 2026-12-05 every search is anchored to the user's niche and off-niche results are dropped (`src/lib/search/niche-query.ts`). If a niche needs better words, edit its `terms` / `anchor` there. |
| "Why this worked is wrong" | A curator rebuilds the analysis from the analysis window. |
| "I paid before the pause" | Check `payments` for their account; the plan end date is in `subscriptions`. Payments started before the pause are still recorded by the webhook. |
| Abuse (harmful scripts, spam accounts) | Note the account, check the audit log and activity, remove roles or ask the user to stop; deletion if needed. |

## Feedback inbox (Admin portal -> Feedback)
- Check it a few times a week. Bugs first: they carry the page and phone/desktop, so try the same page on the same
  kind of device (the test link is fine).
- Reply in plain words and choose **Reply and resolve**: the user gets it under the bell and on the Help page.
  Use **In progress** for things you are working on; **Closed** for duplicates or spam.
- Help topics with many "no" votes need a rewrite in `src/lib/help/articles.ts`. Many "Too long" script reasons
  mean the pacing should be checked.

## After an incident
Write one line in `CHANGES.md` (date, what happened, fix). If code changed, follow the release checklist.
