import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DesignSystemGallery } from "./Gallery";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

/**
 * Design system gallery (2026-12 redesign): every core component in one page, for review in all three themes.
 * Local and preview builds only: on the live site (VERCEL_ENV=production) it is a 404.
 */
export default function DesignSystemPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  return <DesignSystemGallery />;
}
