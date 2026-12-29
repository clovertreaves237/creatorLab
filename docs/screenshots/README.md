# Screenshots (redesign, 2026-12-29)

Taken with `npm run screenshots` (scripts/capture-screenshots.mjs) on the `ui-redesign` branch, signed in as the test
account with the demo data in the database. The account's own name, username and email are replaced by "Demo Creator"
on screen before each picture, and the script refuses to save a picture that still shows them. Creators and videos are
public curated content.

| Folder | Device |
|---|---|
| phone-390 | phone (390 x 844) |
| zfold-cover-344 | Galaxy Z Fold cover screen (344 x 882) |
| zfold-open-880 | Galaxy Z Fold unfolded (880 x 1000) |
| tablet-820 | tablet (820 x 1180) |
| desktop-1440 | desktop (1440 x 900) |

Screens: 01 niche picker, 02 feed, 03 comments (sheet / side panel), 04 video window, 05 Watch mode, 06 Creator
Engine, 07 profile, 08 Help Center, 09 a shared video opened while signed out.

Retake after a visual change: `npm run build && npx next start -p 3100`, then `npm run screenshots`
(`ONLY=tablet-820,phone-390 npm run screenshots` for some sizes).
