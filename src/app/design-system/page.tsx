import { notFound } from "next/navigation";
import { headers } from "next/headers";
import type { Metadata } from "next";
import { DesignSystemGallery } from "./Gallery";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

/** Only the developer's own computer: never the live site, a Vercel preview or a shared test (tunnel) link. */
function isLocalHost(host: string | null | undefined): boolean {
  const h = (host || "").toLowerCase().replace(/:\d+$/, "");
  return h === "localhost" || h === "127.0.0.1" || h === "[::1]";
}

/**
 * Design system gallery (2026-12 redesign): a working reference sheet for the team (type sizes, colours, demo
 * components with placeholder text). It is NOT a user page, so it opens only on localhost; everywhere else 404.
 */
export default async function DesignSystemPage() {
  const host = (await headers()).get("host");
  if (process.env.VERCEL_ENV === "production" || !isLocalHost(host)) notFound();
  return <DesignSystemGallery />;
}
