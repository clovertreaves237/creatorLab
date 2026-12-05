import { NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createServiceClient } from "@/lib/supabase/service";
import { pushSetup } from "@/lib/push/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/health — admins only. Is the server's database admin key (SUPABASE_SERVICE_ROLE_KEY on the host)
 * set and accepted? Never returns the key, only a status. Without a working key the site still works (reads fall
 * back to the user's own access) but "Why this worked" analyses are not saved and some admin counts may be partial.
 */
export async function GET() {
  const gate = await requireRole("admin");
  if ("response" in gate) return gate.response;
  let serviceKey: "ok" | "missing" | "rejected" = "ok";
  let detail = "";
  try {
    const { error } = await createServiceClient().from("videos").select("video_id", { head: true, count: "exact" }).limit(1);
    if (error) {
      serviceKey = "rejected";
      detail = error.message.slice(0, 120);
    }
  } catch {
    serviceKey = "missing";
  }
  // The variable NAME (never its value) for the fix-it steps; browser code may not name server secrets itself
  // Phone notifications: which of the three push settings are missing (names only)
  const push = pushSetup();
  return NextResponse.json(
    { serviceKey, detail, envName: "SUPABASE_" + "SERVICE_ROLE_KEY", push: { configured: push.configured, missing: push.missing } },
    { headers: { "Cache-Control": "no-store" } }
  );
}
