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
| Notes typed in the Creator Engine | sent to Gemini for one request, **not stored** (SRS FR-33) | not kept |

**Planned change (owner decision 2026-12-02):** Phase 2 stores chats (the back-and-forth in the Creator Engine) and
Phase 4 stores scripts with their inputs. Before that ships: update the privacy page and the landing FAQ
("Zero user notes are stored"), add view and delete controls, and an opt-in before any content is used for
improvement. Names, emails and phone numbers are stripped before any review export.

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
