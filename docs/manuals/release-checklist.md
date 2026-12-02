# Release checklist

Run on a **phone** (or a 375 px wide browser) through the preview tunnel before asking for approval, and on the live
site right after a deploy. Check each theme (Sketchbook, Studio Clay, Signal Grid) for new pages.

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
- [ ] "Why this worked" works on a card that is not #1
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

Later phases add their own section here (chat, profile photo, help, notifications).
