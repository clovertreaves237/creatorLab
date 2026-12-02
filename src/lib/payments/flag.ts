/**
 * The single switch for paid plans. See PAYMENTS_README.md.
 *
 * Set PAYMENTS_ENABLED=true (Vercel env + .env.local) and rebuild to bring payments back.
 * Anything else (unset, "false") = payments paused: every user sees all content, no payment code runs,
 * no pricing or upgrade UI is shown. The value is copied into NEXT_PUBLIC_PAYMENTS_ENABLED at build
 * time by next.config.ts, so the server and the browser always agree.
 *
 * No imports and no "server-only": client components read it too.
 */
export function paymentsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_PAYMENTS_ENABLED === "true";
}

/** The plan name reported while payments are paused: everyone gets everything. */
export const OPEN_PLAN = "open" as const;
