import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

/** Phase 3: profile photo (crop, resize, secure storage), personalization profile, photo in navbar and chat. */
const read = (f) => fs.readFileSync(f, "utf8");

test("Profile and personalization (Phase 3)", async (t) => {
  await t.test("1. Photos are checked, cropped and resized in the browser before upload", () => {
    const media = read("src/components/profile/ProfileMedia.tsx");
    assert.match(media, /if \(!TYPES\.includes\(file\.type\)\) return setError\("Use a JPG, PNG or WebP image\."\);/, "type checked before cropping");
    assert.match(media, /if \(file\.size > MAX_BYTES\) return setError\("The image must be 5 MB or smaller\."\);/, "size checked before cropping");
    assert.match(media, /if \(kind === "avatar"\) return setToCrop\(file\);/, "profile pictures always go through the cropper");
    const crop = read("src/components/profile/AvatarCropper.tsx");
    assert.match(crop, /export const AVATAR_SIZE = 512;/);
    assert.match(crop, /toBlob\("image\/webp"\)[\s\S]*toBlob\("image\/jpeg"\)/, "WebP with a JPEG fallback (older iPhones)");
    assert.match(crop, /onPointerDown[\s\S]*onPointerMove/, "drag to position");
    assert.match(crop, /aria-label=(\{t\()?"Zoom"/);
    assert.match(crop, /ArrowLeft/, "keyboard nudging");
  });

  await t.test("2. Storage stays secure: own folder only, old picture removed only from that folder", () => {
    const sql = read("supabase/migrations/20261127000001_portal_database.sql");
    assert.match(sql, /'profile-media', 'profile-media', true, 5242880, array\['image\/jpeg', 'image\/png', 'image\/webp'\]/, "the bucket itself enforces 5 MB and image types");
    assert.match(sql, /\(storage\.foldername\(name\)\)\[1\] = auth\.uid\(\)::text/, "users write only in their own folder");
    const media = read("src/components/profile/ProfileMedia.tsx");
    assert.match(media, /const marker = `\/storage\/v1\/object\/public\/profile-media\/\$\{uid\}\/`;/);
    assert.match(media, /if \(at < 0\) return;/, "never deletes outside the user's folder");
    assert.match(read("src/app/api/profile/route.ts"), /v\.startsWith\(base\)/, "only URLs in the user's own folder are saved on the profile");
  });

  await t.test("3. Personalization: view, edit (only known options, capped text) and clear", () => {
    const api = read("src/app/api/personalization/route.ts");
    for (const m of ["GET", "POST", "DELETE"]) assert.match(api, new RegExp(`export async function ${m}\\(`), m);
    assert.match(api, /requireRole\("user"\)/);
    assert.match(api, /pick\(body\.user_type, values\("userType"\)\)/);
    assert.match(api, /audience: text\(body\.audience, 300\)/);
    assert.doesNotMatch(api, /onboarding_completed_at/, "clearing never sends the user back through onboarding");
    assert.doesNotMatch(api, /\brole\b\s*:/, "the role is never written here");
    const card = read("src/components/profile/PersonalizationCard.tsx");
    for (const label of ["Your audience", "Your content style", "Where you post", "Your goals", "Experience level", "Language you create in", "Clear my personalization"]) {
      assert.ok(card.includes(label), label);
    }
    assert.match(read("src/app/(main)/profile/page.tsx"), /<PersonalizationCard \/>/);
  });

  await t.test("4. The Creator Engine uses the personalization on every request", () => {
    const profile = read("src/lib/chat/profile.ts");
    assert.match(profile, /audience, content_style/);
    assert.match(profile, /p\.audience && `Audience: \$\{p\.audience\}`/);
    assert.match(profile, /p\.contentStyle && `Content style: \$\{p\.contentStyle\}`/);
    const route = read("src/app/api/chats/[id]/messages/route.ts");
    assert.match(route, /const profile = await loadCreatorProfile\(db, account\.userId\);/, "loaded for every message, so edits apply at once");
  });

  await t.test("5. The photo shows in the navbar and next to chat messages, and refreshes when changed", () => {
    const header = read("src/components/layout/Header.tsx");
    assert.match(header, /<UserAvatar name=\{shownName\} avatarUrl=\{avatarUrl\} size=\{36\} \/>/, "desktop");
    assert.match(header, /<UserAvatar name=\{shownName\} avatarUrl=\{avatarUrl\} size=\{32\} \/>/, "phone");
    assert.match(header, /addEventListener\("creatorlab:profile-updated", load\)/);
    assert.match(read("src/app/(main)/script-generator/page.tsx"), /addEventListener\("creatorlab:profile-updated", load\)/);
    assert.match(read("src/components/profile/ProfileMedia.tsx"), /announceProfileChange\(\);/);
  });

  await t.test("6. The database change is additive", () => {
    const sql = read("supabase/migrations/20261204000001_profile_personalization.sql");
    assert.match(sql, /add column if not exists audience text/);
    assert.match(sql, /add column if not exists content_style text/);
    assert.doesNotMatch(sql, /drop table|drop column|delete from|truncate/i);
  });
});

test("Test-version label (preview builds only)", async (t) => {
  const P = await import("../src/lib/preview.ts");
  await t.test("tunnel and local hosts are previews; the live site never is", () => {
    assert.equal(P.isPreviewHost("ambassador-labs-landscape-beautifully.trycloudflare.com"), true);
    assert.equal(P.isPreviewHost("localhost:3100"), true);
    assert.equal(P.isPreviewHost("192.168.0.108:3000"), true);
    assert.equal(P.isPreviewHost("creator-lab-beta.vercel.app"), false);
    assert.equal(P.isPreviewHost(""), false);
    assert.match(fs.readFileSync("src/components/layout/Header.tsx", "utf8"), /<PreviewBadge \/>/);
    assert.match(fs.readFileSync("src/app/(auth)/signin/page.tsx", "utf8"), /<PreviewSignInNote \/>/);
  });
});
