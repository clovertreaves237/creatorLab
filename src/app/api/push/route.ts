import { NextRequest, NextResponse } from "next/server";
import { requireRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";
import { pushConfigured, vapidPublicKey } from "@/lib/push/server";

/**
 * Phone / desktop notifications (Phase 6), opt-in per device.
 * GET    /api/push                                   { configured, publicKey, devices }
 * POST   /api/push { endpoint, keys: { p256dh, auth } }   switch on for this device
 * DELETE /api/push { endpoint }                      switch off for this device
 */
const validEndpoint = (v: unknown): v is string => typeof v === "string" && /^https:\/\/[^\s]{10,990}$/.test(v);
const validKey = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9_-]{10,200}={0,2}$/.test(v);

export async function GET() {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const db = await createClient();
  const { count, error } = await db.from("push_subscriptions").select("id", { count: "exact", head: true }).eq("user_id", gate.account.userId);
  // The browser gets the public key from here (read at runtime), not from the build
  return NextResponse.json({ configured: pushConfigured(), publicKey: pushConfigured() ? vapidPublicKey() : "", devices: error ? 0 : count ?? 0, available: !error });
}

export async function POST(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!validEndpoint(body?.endpoint) || !validKey(body?.keys?.p256dh) || !validKey(body?.keys?.auth)) {
    return NextResponse.json({ error: "This device could not be registered." }, { status: 400 });
  }
  const db = await createClient();
  await db.from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", gate.account.userId);
  const { error } = await db.from("push_subscriptions").insert({
    user_id: gate.account.userId,
    endpoint: body.endpoint,
    p256dh: body.keys.p256dh,
    auth: body.keys.auth,
    user_agent: (request.headers.get("user-agent") || "").slice(0, 200),
  });
  if (error) {
    console.error("[push] subscribe:", error.message);
    return NextResponse.json({ error: /push_subscriptions|does not exist|schema cache/i.test(error.message) ? "Notifications are being set up. Please try again later." : "Could not switch on notifications." }, { status: 500 });
  }
  return NextResponse.json({ on: true });
}

export async function DELETE(request: NextRequest) {
  const gate = await requireRole("user");
  if ("response" in gate) return gate.response;
  const body = await request.json().catch(() => ({}));
  if (!validEndpoint(body?.endpoint)) return NextResponse.json({ error: "Unknown device." }, { status: 400 });
  const db = await createClient();
  await db.from("push_subscriptions").delete().eq("endpoint", body.endpoint).eq("user_id", gate.account.userId);
  return NextResponse.json({ on: false });
}
