import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ONBOARDING_OPTIONS } from "@/lib/constants/onboarding";

/**
 * The user's personalization profile, as plain sentences for the Creator Engine prompts.
 * Phase 2 uses the onboarding answers + bio; Phase 3 adds audience, content style and more (same function).
 * Never includes the email address.
 */
export interface CreatorProfile {
  firstName: string | null;
  userType: string | null;
  experience: string | null;
  platforms: string[];
  goals: string[];
  language: string | null;
  location: string | null;
  bio: string | null;
  audience: string | null;
  contentStyle: string | null;
}

const label = (group: keyof typeof ONBOARDING_OPTIONS, value: string | null | undefined): string | null => {
  if (!value) return null;
  const opt = (ONBOARDING_OPTIONS[group] as readonly { value: string; label: string }[]).find((o) => o.value === value);
  return opt?.label ?? value;
};

const PROFILE_COLUMNS = [
  "first_name, display_name, user_type, experience_level, platforms, goals, content_language, country, city, bio, audience, content_style",
  "first_name, display_name, user_type, experience_level, platforms, goals, content_language, country, city, bio",
  "first_name, display_name, user_type, experience_level, platforms, goals, content_language, country, city",
];

export async function loadCreatorProfile(db: SupabaseClient, userId: string): Promise<CreatorProfile> {
  let row: any = null;
  // Newer columns may not exist yet (later migrations): fall back to fewer columns.
  for (const cols of PROFILE_COLUMNS) {
    const { data, error } = await db.from("profiles").select(cols).eq("id", userId).maybeSingle();
    if (!error) {
      row = data;
      break;
    }
  }
  const r = row || {};
  return {
    firstName: (r.first_name || r.display_name || "").toString().split(" ")[0] || null,
    userType: label("userType", r.user_type),
    experience: label("experience", r.experience_level),
    platforms: (Array.isArray(r.platforms) ? r.platforms : []).map((p: string) => label("platforms", p)).filter(Boolean),
    goals: (Array.isArray(r.goals) ? r.goals : []).map((g: string) => label("goals", g)).filter(Boolean),
    language: label("language", r.content_language),
    location: [r.city, r.country].filter(Boolean).join(", ") || null,
    bio: r.bio ? String(r.bio).slice(0, 280) : null,
    audience: r.audience ? String(r.audience).slice(0, 300) : null,
    contentStyle: r.content_style ? String(r.content_style).slice(0, 300) : null,
  };
}

/** A short block of facts for the system prompt. Empty when nothing is known. */
export function profileForPrompt(p: CreatorProfile, nicheName: string): string {
  const lines = [
    `Chosen niche: ${nicheName}`,
    p.firstName && `First name: ${p.firstName}`,
    p.userType && `Describes themselves as: ${p.userType}`,
    p.experience && `Experience: ${p.experience}`,
    p.platforms.length > 0 && `Posts on: ${p.platforms.join(", ")}`,
    p.goals.length > 0 && `Goals: ${p.goals.join(", ")}`,
    p.audience && `Audience: ${p.audience}`,
    p.contentStyle && `Content style: ${p.contentStyle}`,
    p.language && `Creates in: ${p.language}`,
    p.location && `Based in: ${p.location}`,
    p.bio && `Bio: ${p.bio}`,
  ].filter(Boolean);
  return lines.join("\n");
}
