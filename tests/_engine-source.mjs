import fs from "node:fs";
import path from "node:path";

/**
 * The Creator Engine UI is split across the page and src/components/engine/ (Phase 2).
 * Tests that check the engine's UI read all of it as one source.
 */
export function readEngineSource() {
  const dir = "src/components/engine";
  const parts = [fs.readFileSync("src/app/(main)/script-generator/page.tsx", "utf8")];
  for (const f of fs.readdirSync(dir).sort()) if (/\.(tsx?|mjs)$/.test(f)) parts.push(fs.readFileSync(path.join(dir, f), "utf8"));
  return parts.join("\n/* ---- */\n");
}
