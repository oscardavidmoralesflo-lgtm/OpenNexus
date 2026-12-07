"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter, useSelectedLayoutSegments } from "next/navigation";
import { ReactNode, useEffect, useLayoutEffect, useState } from "react";
import { BarChart3, Bot, Building2, CreditCard, Inbox, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Search, Settings, Sparkles, Wallet, X } from "lucide-react";
import { api } from "@/lib/api";
import { brand } from "@/lib/brand";
import { useLanguage, type I18nKey } from "@/lib/i18n";
import { CommunityLinks } from "@/components/community-links";
import { UserMenu } from "@/components/user-menu";
import { CommandPalette } from "@/components/command-palette";
import { ProductUpdates } from "@/components/product-updates";
import { WhatsAppAlertCenter } from "@/components/whatsapp-monitor";
import { appShellExtensions } from "@/lib/extensions/app-shell";
import { CurrentUserContext, isManager } from "@/lib/current-user";
import type { User } from "@/types";

const navigation: { href: string; labelKey: I18nKey; icon: typeof LayoutDashboard }[] = [
  { href: "/", labelKey: "nav.home", icon: LayoutDashboard },
  { href: "/clients", labelKey: "nav.clients", icon: Building2 },
  { href: "/agents", labelKey: "nav.agents", icon: Bot },
  { href: "/inbox", labelKey: "nav.inbox", icon: Inbox },
  { href: "/reports", labelKey: "nav.reports", icon: BarChart3 },
  { href: "/sandbox", labelKey: "nav.sandbox", icon: Sparkles },
];
// Settings closes the list, after whatever a deployment adds.
// "⌘K" on Apple devices, "Ctrl K" elsewhere.
function shortcutLabel() {
  if (typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) return "⌘K";
  return "Ctrl K";
}

const settingsEntry = { href: "/settings", labelKey: "nav.settings" as I18nKey, icon: Settings };

// The sidebar can fold to its icons; the choice is kept per browser.
const COLLAPSED_KEY = "opennexus.sidebar.collapsed";

// Extra path prefixes served without a session (comma-separated, baked at
// build). Lets a deployment add public pages without patching the shell.
const EXTRA_PUBLIC_PATHS = (process.env.NEXT_PUBLIC_PUBLIC_PATHS || "")
  .split(",")
  .map((path) => path.trim())
  .filter(Boolean);

const EXTRA_NAV_ICONS: Record<string, typeof LayoutDashboard> = {
  wallet: Wallet,
  "credit-card": CreditCard,
  billing: Wallet,
  sparkles: Sparkles,
};

// Extra sidebar links (comma-separated `label|href|icon`, baked at build). Lets a
// deployment add nav entries without patching the shell; icon falls back to Wallet.
const EXTRA_NAV = (process.env.NEXT_PUBLIC_EXTRA_NAV || "")
  .split(",")
  .map((entry) => entry.trim())
  .filter(Boolean)
  .map((entry) => {
    const [label, href, icon] = entry.split("|").map((part) => (part || "").trim());
    return { label, href, icon: EXTRA_NAV_ICONS[icon] || Wallet };
  })
  .filter((item) => item.label && item.href);

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { t, lang } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(pathname !== "/login");
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  useLayoutEffect(() => {
    try { setCollapsed(localStorage.getItem(COLLAPSED_KEY) === "1"); } catch {}
  }, []);
  function toggleCollapsed() {
    const next = !collapsed;
    setCollapsed(next);
    try { localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0"); } catch {}
  }
  const isLogin = pathname === "/login";
  // The rendered route, not the address: a portal served on a client's own
  // domain is rewritten to /portal/<slug> by the proxy while the address stays
  // "/" or "/inbox", and the portal page keeps it there. Judged by the address
  // alone, the shell would ask for the agency session, get a 401 and send the
  // signed-in portal user to /login, which rewrites back to the portal.
  const [rootSegment] = useSelectedLayoutSegments();
  const isPortal = pathname.startsWith("/portal/") || rootSegment === "portal";
  const isWidget = pathname.startsWith("/widget/") || rootSegment === "widget";
  const isInvite = pathname.startsWith("/invite/");
  const isPilot = pathname === "/pilot" && rootSegment === "pilot";
  const isExtraPublic = EXTRA_PUBLIC_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
  const isBare = isLogin || isPortal || isWidget || isInvite || isPilot || isExtraPublic;

  // Check the session on entry and revalidate it on every navigation, without
  // taking the shell off screen to do it: `loading` starts true and is only ever
  // cleared, so the full-screen loader covers the first render and nothing more.
  // Once a user is known, navigating keeps the sidebar and the page mounted while
  // the check runs in the background. Losing the session clears the user, which
  // puts the loader back up until the redirect lands.
  useEffect(() => {
    if (isBare) { setLoading(false); setUser(null); return; }
    let cancelled = false;
    api<User>("/auth/me")
      .then((current) => {
        if (cancelled) return;
        setUser(current);
        // The agency asks everyone for two-step verification: until it is on,
        // Security is the only place to go.
        if (current.agency.require_two_factor && !current.two_factor_enabled && pathname !== "/settings/security") router.replace("/settings/security");
      })
      .catch(() => { if (!cancelled) { setUser(null); router.replace("/login"); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [isBare, pathname, router]);

  async function logout() {
    await api("/auth/logout", { method: "POST" });
    // The shell lives in the root layout and survives client-side navigation, so
    // the signed-out identity has to be dropped explicitly.
    setUser(null);
    router.push("/login");
    router.refresh();
  }

  if (isBare) return <>{children}</>;
  if (loading || !user) return <div className="app-loader"><span className="brand-icon"><Image src={brand.mark} alt="" width={32} height={32} /></span><span>{t("shell.loading")}</span></div>;

  const workspaceLabel = <div className="sidebar-workspace">{user.agency.logo_url ? <img src={user.agency.logo_url} alt="" /> : <Building2 size={14} />}<span>{user.agency.name}</span></div>;
  const WorkspaceLabel = appShellExtensions.WorkspaceLabel;

  return (
    <div className={`app-layout${collapsed ? " sidebar-collapsed" : ""}`}>
      <button className="mobile-menu" onClick={() => setMobileOpen(true)} aria-label={t("shell.openMenu")}><Menu /></button>
      {mobileOpen && <div className="sidebar-overlay" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <button type="button" className="sidebar-toggle" onClick={toggleCollapsed} aria-label={collapsed ? t("shell.expandMenu") : t("shell.collapseMenu")} title={collapsed ? t("shell.expandMenu") : t("shell.collapseMenu")}>{collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}</button>
        <div className="brand-row">
          <Link href="/" className="brand"><span className="brand-icon"><Image src={brand.mark} alt="" width={30} height={30} /></span><span>{brand.name}</span></Link>
          <button className="sidebar-close" onClick={() => setMobileOpen(false)} aria-label={t("shell.closeMenu")}><X /></button>
        </div>
        {WorkspaceLabel ? <WorkspaceLabel user={user}>{workspaceLabel}</WorkspaceLabel> : workspaceLabel}
        <button type="button" className="sidebar-search" onClick={() => { setMobileOpen(false); setPaletteOpen(true); }} title={t("palette.title")} aria-label={t("palette.title")}>
          <Search size={15} /><span>{t("palette.button")}</span><kbd>{shortcutLabel()}</kbd>
        </button>
        <nav>
          <span className="nav-label">{t("nav.section")}</span>
          {navigation.filter((item) => item.href !== "/sandbox" || isManager(user.role)).map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} title={t(item.labelKey)} onClick={() => setMobileOpen(false)}><item.icon size={18} /><span>{t(item.labelKey)}</span></Link>;
          })}
          {[...EXTRA_NAV, ...(appShellExtensions.extraNav?.(lang) ?? [])].map((item) => {
            const Icon = item.icon;
            const active = pathname.startsWith(item.href);
            return <Link key={item.href} href={item.href} className={active ? "active" : ""} title={item.label} onClick={() => setMobileOpen(false)}><Icon size={18} /><span>{item.label}</span></Link>;
          })}
          {user.agency.billing_enabled && user.role === "owner" && <Link href="/billing" className={pathname.startsWith("/billing") ? "active" : ""} title={t("nav.billing")} onClick={() => setMobileOpen(false)}><CreditCard size={18} /><span>{t("nav.billing")}</span></Link>}
          <Link href={settingsEntry.href} className={pathname.startsWith(settingsEntry.href) ? "active" : ""} title={t(settingsEntry.labelKey)} onClick={() => setMobileOpen(false)}><settingsEntry.icon size={18} /><span>{t(settingsEntry.labelKey)}</span></Link>
        </nav>
        <div className="sidebar-bottom">
          <WhatsAppAlertCenter key={`${user.agency.id}:${user.id}`} onNavigate={() => setMobileOpen(false)} />
          <ProductUpdates key={`${user.agency.id}:${user.id}`} audienceKey={`${user.agency.id}:${user.id}`} onNavigate={() => setMobileOpen(false)} />
          <CommunityLinks onNavigate={() => setMobileOpen(false)} />
          <UserMenu name={user.name} detail={user.email} onLogout={logout} />
        </div>
      </aside>
      <CommandPalette user={user} open={paletteOpen} onOpenChange={setPaletteOpen} />
      <main className="main-content"><CurrentUserContext.Provider value={user}>{children}</CurrentUserContext.Provider></main>
    </div>
  );
}
