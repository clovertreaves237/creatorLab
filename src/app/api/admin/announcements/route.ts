import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { isLiveNiche } from "@/lib/constants/niches";
import { pushConfigured, pushSetup, sendPushes, type PushTarget } from "@/lib/push/server";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const missing = (m: string) => /announcement|does not exist|schema cache|could not find the function/i.test(m);
const notReady = () =>
  NextResponse.json({ error: "Announcements are not set up yet: apply supabase/migrations/20261207000001_announcements_push.sql.", code: "ANNOUNCEMENTS_MISSING" }, { status: 503 });

/**
 * Admin: "What's new" announcements (Phase 6). Published only by an admin here, never automatically.
 * GET  /api/admin/announcements                    history with reach (notified, read, push sent/failed)
 * POST /api/admin/announcements { title, body, link?, audience, push? }
 *      -> a notification under every targeted user's bell; with push: also a phone/desktop notification to users
 *         who switched push on. Audited (publish_announcement).
 */
export async function GET() {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { data, error } = await db.rpc("announcement_stats", { p_limit: 50 });
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: error.message }, { status: 500 });
  // pushMissing: names (never values) of push settings absent on the server, shown to the admin with the fix
  return NextResponse.json({ announcements: data || [], pushConfigured: pushConfigured(), pushMissing: pushSetup().missing });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  const title = typeof body?.title === "string" ? body.title.replace(/\s+/g, " ").trim() : "";
  const text = typeof body?.body === "string" ? body.body.replace(/\s+/g, " ").trim() : "";
  const link = typeof body?.link === "string" ? body.link.trim() : "";
  const audience = typeof body?.audience === "string" ? body.audience : "all";
  if (title.length < 3 || title.length > 100) return NextResponse.json({ error: "Title: 3 to 100 characters." }, { status: 400 });
  if (text.length < 3 || text.length > 300) return NextResponse.json({ error: "Description: 3 to 300 characters." }, { status: 400 });
  if (link && !(/^\/[^\s]*$/.test(link) || /^https:\/\/[^\s]+$/.test(link)) ) {
    return NextResponse.json({ error: "Link: a page in CreatorLab (starting with /) or an https:// address." }, { status: 400 });
  }
  if (!["all", "curators", "admins"].includes(audience) && !isLiveNiche(audience)) return NextResponse.json({ error: "Unknown audience." }, { status: 400 });

  const db = await createClient();
  const { data, error } = await db.rpc("publish_announcement", { p_title: title, p_body: text, p_link: link || null, p_audience: audience });
  if (error) return missing(error.message) ? notReady() : NextResponse.json({ error: error.message }, { status: 400 });
  const result = data as { id: string; notified: number };

  let push: { sent: number; failed: number } | null = null;
  if (body?.push === true && pushConfigured()) {
    const { data: targets, error: tErr } = await db.rpc("announcement_push_targets", { p_id: result.id });
    if (!tErr && Array.isArray(targets) && targets.length) {
      const r = await sendPushes(targets as PushTarget[], { title: `New in CreatorLab: ${title}`, body: text, url: link || "/whats-new" });
      await db.rpc("record_push_result", { p_id: result.id, p_sent: r.sent, p_failed: r.failed, p_gone: r.gone });
      push = { sent: r.sent, failed: r.failed };
    } else {
      push = { sent: 0, failed: 0 };
    }
  }
  return NextResponse.json({ published: true, id: result.id, notified: result.notified, push });
}
