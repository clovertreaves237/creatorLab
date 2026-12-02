/**
 * Test (preview) builds: the app served from this PC through the Cloudflare tunnel, or locally.
 * The live site is never a preview. Pure function so it can be unit tested.
 */
export function isPreviewHost(host: string | null | undefined): boolean {
  const h = (host || "").toLowerCase().split(":")[0];
  if (!h) return false;
  return (
    h.endsWith(".trycloudflare.com") ||
    h === "localhost" ||
    h === "127.0.0.1" ||
    h.endsWith(".localhost") ||
    /^192\.168\.\d+\.\d+$/.test(h) ||
    /^10\.\d+\.\d+\.\d+$/.test(h)
  );
}
