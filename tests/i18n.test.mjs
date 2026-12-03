import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

/** Site language: English / French switch. */
const C = await import("../src/lib/i18n/config.ts");
const T = await import("../src/lib/i18n/translate.ts");
const { FR, FR_PATTERNS } = await import("../src/lib/i18n/fr.ts");
const read = (f) => fs.readFileSync(f, "utf8");

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

test("Site language (English / French)", async (t) => {
  await t.test("1. First visit follows the phone's language; English otherwise", () => {
    assert.equal(C.langFromAcceptLanguage("fr-CM,fr;q=0.9,en;q=0.8"), "fr");
    assert.equal(C.langFromAcceptLanguage("en-GB,en;q=0.9,fr;q=0.8"), "en");
    assert.equal(C.langFromAcceptLanguage("en;q=0.5,fr;q=0.9"), "fr", "quality values decide");
    assert.equal(C.langFromAcceptLanguage("de-DE"), "en");
    assert.equal(C.langFromAcceptLanguage(null), "en");
  });

  await t.test("2. Translation: French when known, English fallback, placeholders and French plurals", () => {
    assert.equal(T.translate("fr", "Sign in"), "Se connecter");
    assert.equal(T.translate("en", "Sign in"), "Sign in");
    assert.equal(T.translate("fr", "A sentence nobody translated"), "A sentence nobody translated");
    assert.equal(T.translate("fr", "Step {n} of {total}", { n: 2, total: 5 }), "Étape 2 sur 5");
    // French uses the singular for 0 and 1
    assert.equal(T.plural("fr", 0, "one", "many"), T.translate("fr", "one"));
    assert.equal(T.plural("en", 0, "one", "many"), "many");
  });

  await t.test("3. Database texts: system notifications and niche names translate; admin text stays as written", () => {
    assert.equal(T.translateText("fr", "Welcome to CreatorLab"), "Bienvenue sur CreatorLab");
    assert.equal(T.translateText("fr", "New creators in Tech News"), "Nouveaux créateurs dans Actu tech");
    assert.equal(T.translateText("fr", "New: Scripts of any length"), "Nouveau : Scripts of any length");
    assert.equal(T.translateText("fr", "You are now a curator"), "Vous êtes maintenant curateur");
    assert.equal(T.translateText("fr", "Our team wrote this"), "Our team wrote this");
    assert.equal(T.translateText("en", "Welcome to CreatorLab"), "Welcome to CreatorLab");
    assert.ok(FR_PATTERNS.length > 0);
  });

  await t.test("4. Every French entry keeps the same {placeholders} as the English", () => {
    for (const [en, fr] of Object.entries(FR)) {
      const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(",");
      assert.equal(ph(fr), ph(en), `placeholders differ for: ${en}`);
    }
  });

  await t.test("5. Every sentence passed to t() in the app has a French translation", () => {
    const missing = new Set();
    for (const f of walk("src")) {
      const s = read(f);
      for (const m of s.matchAll(/\bt\(\s*("(?:[^"\\]|\\.)*")/g)) {
        const key = JSON.parse(m[1]);
        if (!(key in FR)) missing.add(`${key}  (${f})`);
      }
    }
    assert.deepEqual([...missing], [], "add these to src/lib/i18n/fr.ts");
  });

  await t.test("6. The switch: server renders the chosen language, html lang follows, choice saved for a year", () => {
    const layout = read("src/app/layout.tsx");
    assert.match(layout, /const lang = await getLang\(\);/);
    assert.match(layout, /<html lang=\{lang\}/);
    assert.match(layout, /<LanguageProvider initialLang=\{lang\}>/);
    const provider = read("src/components/i18n/LanguageProvider.tsx");
    assert.match(provider, /max-age=\$\{60 \* 60 \* 24 \* 365\}/);
    assert.match(provider, /document\.documentElement\.lang = next/);
    assert.match(read("src/components/layout/Header.tsx"), /setLang\(lang === "en" \? "fr" : "en"\)/);
  });
});
