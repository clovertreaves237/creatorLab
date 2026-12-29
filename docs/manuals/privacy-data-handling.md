# Privacy and data handling

How CreatorLab handles personal data in practice. The public text is `src/app/privacy/page.tsx`; keep both in step.
Legal basis referenced in the app: Cameroon Law No. 2024/017 on personal data protection.

## What is stored, and for how long
| Data | Where | Kept |
|---|---|---|
| Account: email, name, username, onboarding answers, avatar, bio | `profiles`, Supabase Auth, `profile-media` | until account deletion (removed within 90 days of the request) |
| Script requests (who, niche, topic, time; **no notes**) | `script_requests` | until account deletion |
| Generated scripts | `generated_scripts` | until the user deletes them or the account |
| Activity events | `activity_events` | until account deletion |
| Notifications | `notifications` | until the user deletes them or the account |
| Staff changes | `audit_log` | one year |
| Payment records from past purchases | `payments`, `subscriptions` | as long as needed for accounting and the law |
| Creator Engine chats: messages, attached notes and sources, replies (Phase 2) | `chats`, `chat_messages` | until the user deletes the chat or the account |
| Video comments (author, tag, text, time) and reports; **seen by every signed-in user** with the author's display name and photo | `video_comments`, `video_comment_reports` | until the author deletes the comment, staff delete it, the video is removed, or the account is deleted |

**Changed in Phase 2 (owner decision 2026-12-02):** chats are now stored (privacy page, landing FAQ and footer updated;
users rename and delete chats in the sidebar). Phase 4 added the opt-in, feedback signals and anonymizing
(below); users view and delete saved scripts in Profile > Script History.

## Improvement opt-in (Phase 4)
- Off by default (`profiles.improvement_opt_in`); users switch it on or off on Profile > Settings.
- Only opted-in users' scripts with a thumbs up or a copy (never a thumbs down) are collected, weekly or on "Collect now".
- Anonymized in the database first (`anonymize_text`): own names -> [NAME], emails -> [EMAIL], phones -> [PHONE].
  Other people's names are not detected: the admin review must catch them (edit or reject).
- Authors are never readable through the API. Exports (JSONL) contain only anonymized content and signals.
- Withdrawal, deleting the script or a deletion request removes the user's examples immediately (trigger + cascade).
- Approved examples are only used as style references in prompts; nothing trains a model.

## Phone notifications (Phase 6)
- Opt-in per device. We store the browser's push address and keys (`push_subscriptions`), no phone number.
- Used only for announcements the team publishes. Turning it off (What's new or Profile > Settings) deletes the
  device's row; addresses the push service reports as gone are deleted automatically.
- Delivery goes through the browser maker's push service (Google, Apple or Mozilla).

## Who processes data
Supabase (database, auth, storage), Google (Gemini, YouTube Data API, Google sign-in, Gmail for invitations),
Vercel (hosting, short logs), YouTube/TikTok embedded players. Fapshi only when payments are on.

## Handling requests
| Request | Steps |
|---|---|
| Delete my account | User: Account Settings → request deletion (sets `deletion_requested_at`). Admin: Overview → deletion requests; remove within 90 days, including script requests. |
| Delete a script / notification | The user deletes it in the app (RLS allows owners only). |
| Copy of my data | Reply by email with the user's rows from the tables above (admin with SQL). Verify identity from the account email first. |
| Correct my data | The user edits profile and onboarding answers; anything else an admin fixes and the audit log records it. |

## Rules
- Never put personal data in URLs, logs or analytics events.
- Server secrets stay on the server; the browser never sees service keys.
- Admins only look at personal data to solve a user's request or a security issue.
- Content used for improvement (Phase 4) only with opt-in, anonymized, and the owner reviews it before use.
