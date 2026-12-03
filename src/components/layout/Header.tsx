"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Globe, Menu, X, User, LogOut, Settings, ChevronDown, CheckCircle2, Bookmark, ClipboardList, ShieldCheck, CreditCard, MessageSquarePlus, Megaphone } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { ThemeSettings } from "@/components/layout/ThemeSettings";
import { createClient } from "@/lib/supabase/client";
import { paymentsEnabled } from "@/lib/payments/flag";
import { UserAvatar } from "@/components/engine/MessageAvatar";
import { PreviewBadge } from "@/components/layout/PreviewBadge";
import { openFeedback } from "@/components/feedback/FeedbackDialog";
import { useLanguage } from "@/components/i18n/LanguageProvider";

export function Header() {
  const pathname = usePathname();
  const supabase = createClient();

  const { lang, setLang, t } = useLanguage();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Authenticated user state
  const [user, setUser] = useState<{
    id: string;
    email?: string;
    displayName: string;
    initials: string;
    isVerified: boolean;
  } | null>(null);

  useEffect(() => {
    const checkUser = async () => {
      const { data } = await supabase.auth.getUser();
      if (data?.user) {
        const email = data.user.email || "";
        const metaName =
          data.user.user_metadata?.display_name ||
          data.user.user_metadata?.first_name ||
          email.split("@")[0] ||
          "Creator";

        const first = data.user.user_metadata?.first_name?.[0] || "";
        const last = data.user.user_metadata?.last_name?.[0] || "";
        const initials = (first + last).toUpperCase() || metaName.slice(0, 2).toUpperCase() || "SC";

        setUser({
          id: data.user.id,
          email,
          displayName: metaName,
          initials,
          isVerified: Boolean(data.user.email_confirmed_at),
        });
      } else {
        setUser(null);
      }
    };

    checkUser();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event: string, session: any) => {
        if (session?.user) {
          const email = session.user.email || "";
          const metaName =
            session.user.user_metadata?.display_name ||
            session.user.user_metadata?.first_name ||
            email.split("@")[0] ||
            "Creator";

          const first = session.user.user_metadata?.first_name?.[0] || "";
          const last = session.user.user_metadata?.last_name?.[0] || "";
          const initials = (first + last).toUpperCase() || metaName.slice(0, 2).toUpperCase() || "SC";

          setUser({
            id: session.user.id,
            email,
            displayName: metaName,
            initials,
            isVerified: Boolean(session.user.email_confirmed_at),
          });
        } else {
          setUser(null);
        }
      }
    );

    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      authListener?.subscription?.unsubscribe();
      document.removeEventListener("mousedown", handleClickOutside);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the Supabase browser client is a stable singleton
  }, []);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setUserDropdownOpen(false);
    // Full load: drops pages cached while signed in, so no stale signed-in UI or redirects remain
    window.location.replace("/signin");
  };

  // Staff links come from the server (database role); the admin path is only sent to admins (FR-6).
  const [staff, setStaff] = useState<{ isCurator: boolean; adminPath: string | null; plan: string | null }>({ isCurator: false, adminPath: null, plan: null });
  // Profile photo and display name from the database (Phase 3); refreshed when the profile changes
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [dbName, setDbName] = useState<string | null>(null);
  useEffect(() => {
    if (!user?.id) {
      setStaff({ isCurator: false, adminPath: null, plan: null });
      return;
    }
    const load = () =>
      fetch("/api/me", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((me) => {
          if (!me) return;
          setStaff({ isCurator: Boolean(me.isCurator), adminPath: me.adminPath || null, plan: me.plan || "free" });
          setAvatarUrl(me.avatarUrl || null);
          setDbName(me.displayName || null);
        })
        .catch(() => {});
    load();
    // Re-check after Back/Forward or returning to the tab (e.g. after paying), so the badge is never stale
    const onShow = (e: PageTransitionEvent) => e.persisted && load();
    const onVisible = () => document.visibilityState === "visible" && load();
    window.addEventListener("pageshow", onShow);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("creatorlab:profile-updated", load);
    return () => {
      window.removeEventListener("pageshow", onShow);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("creatorlab:profile-updated", load);
    };
  }, [user?.id, pathname]);
  const shownName = dbName || user?.displayName || "";
  // Payments paused (PAYMENTS_README.md): no Subscribe button, plan badge or Plan & Billing link anywhere.
  const showBilling = paymentsEnabled();
  const planLabel = !showBilling ? null : staff.plan === "agency" ? "Agency & Academy" : staff.plan === "creator" ? "Creator" : null;

  const navLinks = [
    { href: "/niches", label: t("Niches") },
    { href: "/script-generator", label: t("Creator Engine") },
    { href: "/help", label: t("Help") },
  ];

  return (
    <header className="sticky top-0 z-40 w-full bg-paper">
      <div className="max-w-7xl mx-auto px-4 sm:px-8 h-20 flex items-center justify-between gap-2 md:gap-6">
        <span className="flex min-w-0 items-center">
          <Link href="/" aria-label={t("CreatorLab home")} className="shrink-0">
            <Logo size="sm" />
          </Link>
          <PreviewBadge />
        </span>

        <nav className="hidden md:flex items-center gap-6 lg:gap-10 text-[15px] font-medium text-ink">
          {navLinks.map((l) => (
            <Link key={l.href} href={l.href} className="hover:underline underline-offset-[6px] decoration-2">
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-5">
          <button
            onClick={() => setLang(lang === "en" ? "fr" : "en")}
            className="flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-pencil hover:text-ink"
            title={t("Switch language")}
            aria-label={lang === "en" ? "Passer en français" : "Switch to English"}
          >
            <Globe className="w-4 h-4" />
            <span>{lang.toUpperCase()}</span>
          </button>

          <ThemeSettings signedIn={Boolean(user)} />

          {user && <NotificationBell />}

          {user && showBilling && staff.plan === "free" && (
            <Link href="/billing" className="hidden md:inline-flex min-h-[44px] items-center rounded-xl bg-ink px-5 text-sm font-extrabold text-white hover:bg-ink-soft">
              {t("Subscribe")}
            </Link>
          )}
          {user && planLabel && (
            <Link href="/billing" className="hidden md:inline-flex items-center rounded-full border-2 border-ink px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-ink hover:bg-paper-deep" title={t("Your plan")}>
              {planLabel}
            </Link>
          )}
          {user ? (
            <div className="relative" ref={dropdownRef}>
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 text-left"
                aria-expanded={userDropdownOpen}
              >
                <UserAvatar name={shownName} avatarUrl={avatarUrl} size={36} />
                <span className="text-sm font-semibold text-ink max-w-[120px] truncate">{shownName}</span>
                <ChevronDown className="w-4 h-4 text-pencil" />
              </button>

              {userDropdownOpen && (
                <div className="sk-card absolute right-0 mt-3 w-60 p-2 z-50 text-sm">
                  <div className="px-3 py-2.5 border-b border-line mb-1">
                    <p className="font-bold text-ink truncate">{shownName}</p>
                    <p className="text-xs text-pencil truncate mt-0.5">{user.email}</p>
                    {user.isVerified && (
                      <p className="flex items-center gap-1 text-xs text-score mt-1.5 font-medium">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t("Verified account")}
                      </p>
                    )}
                  </div>
                  {[
                    { href: "/niches", icon: Bookmark, label: t("Saved Niches") },
                    { href: "/profile", icon: User, label: t("Profile & Dashboard") },
                    ...(showBilling ? [{ href: "/billing", icon: CreditCard, label: t("Plan & Billing") }] : []),
                    { href: "/whats-new", icon: Megaphone, label: t("What's new") },
                    { href: "/account", icon: Settings, label: t("Account Settings") },
                    ...(staff.isCurator ? [{ href: "/profile?tab=curator", icon: ClipboardList, label: t("Curator Workspace") }] : []),
                    ...(staff.adminPath ? [{ href: staff.adminPath, icon: ShieldCheck, label: t("Admin Portal") }] : []),
                  ].map(({ href, icon: Icon, label }) => (
                    <Link
                      key={href}
                      href={href}
                      onClick={() => setUserDropdownOpen(false)}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-md text-pencil hover:text-ink hover:bg-ink/[0.05]"
                    >
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </Link>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setUserDropdownOpen(false);
                      openFeedback();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-pencil hover:text-ink hover:bg-ink/[0.05]"
                  >
                    <MessageSquarePlus className="w-4 h-4" />
                    <span>{t("Send feedback")}</span>
                  </button>
                  <div className="border-t border-line my-1" />
                  <button
                    onClick={handleSignOut}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-red-700 hover:bg-red-50"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t("Sign Out")}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link href="/signin" className="text-[15px] font-medium text-ink hover:underline underline-offset-[6px] decoration-2">
                {t("Login")}
              </Link>
              <Link href="/signup" className="sk-btn px-7 py-3">
                {t("Get Started")}
              </Link>
            </>
          )}
        </div>

        <div className="md:hidden flex shrink-0 items-center">
          <ThemeSettings signedIn={Boolean(user)} />
          {user && <NotificationBell />}
          {user && (
            <Link href="/profile" aria-label={t("Your profile")} className="flex h-11 w-11 items-center justify-center max-[369px]:hidden">
              <UserAvatar name={shownName} avatarUrl={avatarUrl} size={32} />
            </Link>
          )}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 text-ink"
            aria-label={t("Toggle menu")}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden px-4 pb-6 pt-2 bg-paper border-b-2 border-ink flex flex-col gap-1">
          {navLinks.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setMobileMenuOpen(false)}
              className="py-3 text-base font-medium text-ink border-b border-line"
            >
              {l.label}
            </Link>
          ))}

          <button
            onClick={() => setLang(lang === "en" ? "fr" : "en")}
            className="flex items-center justify-between py-3 text-base font-medium text-ink border-b border-line"
          >
            <span>{t("Language")}</span>
            <span className="flex items-center gap-1.5 text-pencil">
              <Globe className="w-4 h-4" />
              {lang.toUpperCase()}
            </span>
          </button>

          {user ? (
            <>
              <Link href="/profile" onClick={() => setMobileMenuOpen(false)} className="py-3 text-base text-ink border-b border-line">
                {t("Profile & Dashboard")}
              </Link>
              {!showBilling ? null : staff.plan === "free" ? (
                <Link href="/billing" onClick={() => setMobileMenuOpen(false)} className="my-2 flex min-h-[48px] items-center justify-center rounded-xl bg-ink text-base font-extrabold text-white">
                  {t("Subscribe")}
                </Link>
              ) : (
                <Link href="/billing" onClick={() => setMobileMenuOpen(false)} className="flex items-center justify-between py-3 text-base text-ink border-b border-line">
                  {t("Plan & Billing")}
                  {planLabel && <span className="rounded-full border-2 border-ink px-2 py-0.5 text-[11px] font-extrabold uppercase">{planLabel}</span>}
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openFeedback();
                }}
                className="py-3 text-left text-base text-ink border-b border-line"
              >
                {t("Send feedback")}
              </button>
              <Link href="/whats-new" onClick={() => setMobileMenuOpen(false)} className="py-3 text-base text-ink border-b border-line">
                {t("What's new")}
              </Link>
              <Link href="/account" onClick={() => setMobileMenuOpen(false)} className="py-3 text-base text-ink border-b border-line">
                {t("Account Settings")}
              </Link>
              {staff.isCurator && (
                <Link href="/profile?tab=curator" onClick={() => setMobileMenuOpen(false)} className="py-3 text-base text-ink border-b border-line">
                  {t("Curator Workspace")}
                </Link>
              )}
              {staff.adminPath && (
                <Link href={staff.adminPath} onClick={() => setMobileMenuOpen(false)} className="py-3 text-base text-ink border-b border-line">
                  {t("Admin Portal")}
                </Link>
              )}
              <button onClick={handleSignOut} className="py-3 text-base text-left text-red-700">
                {t("Sign Out")}
              </button>
            </>
          ) : (
            <div className="pt-4 grid grid-cols-2 gap-3">
              <Link href="/signin" onClick={() => setMobileMenuOpen(false)} className="sk-btn">
                {t("Login")}
              </Link>
              <Link href="/signup" onClick={() => setMobileMenuOpen(false)} className="sk-btn-ink">
                {t("Get Started")}
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
}
