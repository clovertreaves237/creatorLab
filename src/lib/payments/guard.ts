import { NextResponse } from "next/server";
import { paymentsEnabled } from "./flag";

/**
 * For payment API routes: while payments are paused they answer 404 (as if they did not exist) and run
 * no payment code. Returns null when payments are on. Not used by /api/payments/webhook, which keeps
 * recording payments that were already in progress (see PAYMENTS_README.md).
 */
export function paymentsPausedResponse(): NextResponse | null {
  if (paymentsEnabled()) return null;
  return NextResponse.json({ error: "Not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
}
