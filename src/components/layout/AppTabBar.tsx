"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PenLine, PlaySquare, Search, UserRound } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { cn } from "@/lib/utils";

/**
 * App tab bar (owner 2026-12-29: "it should look like an actual app on phones and tablets").
 * Below 1024px, a bottom bar with the four main places, like a native app: Videos, Topics, Creator Engine, Profile.
 * Shown on the signed-in app pages only (not the landing page, sign-in, legal pages or a public shared video), and
 * not inside the Creator Engine chat, whose message box sits at the bottom of the screen (as chat apps do).
 * A spacer of the same height keeps the bar from covering the end of the page.
 */
const TABS = [
  { href: "/niches", match: ["/niches"], label: "Videos", icon: PlaySquare },
  { href: "/search", match: ["/search"], label: "Topics", icon: Search },
  { href: "/script-generator", match: ["/script-generator"], label: "Creator Engine", icon: PenLine },
  { href: "/profile", match: ["/profile", "/account", "/whats-new", "/help"], label: "Profile", icon: UserRound },
] as const;

const APP_PATHS = ["/niches", "/search", "/profile", "/account", "/whats-new", "/help"];

export function AppTabBar() {
  const { t } = useLanguage();
  const pathname = usePathname() || "/";
  const onAppPage = APP_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/")) && !/^\/niches\/[^/]+\/v\//.test(pathname);
  if (!onAppPage) return null;

  return (
    <>
      <div aria-hidden className="h-[calc(64px+env(safe-area-inset-bottom))] lg:hidden" />
      <nav
        aria-label={t("Main")}
        className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto grid h-16 max-w-xl grid-cols-4">
          {TABS.map(({ href, match, label, icon: Icon }) => {
            const active = match.some((m) => pathname === m || pathname.startsWith(m + "/"));
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full flex-col items-center justify-center gap-1 text-caption font-bold transition-colors duration-1",
                    active ? "text-ink" : "text-pencil hover:text-ink"
                  )}
                >
                  <span className={cn("flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-1", active && "bg-hl-yellow")}>
                    <Icon className="h-5 w-5" strokeWidth={active ? 2.5 : 2} aria-hidden />
                  </span>
                  <span className="max-w-full truncate px-1">{t(label)}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
