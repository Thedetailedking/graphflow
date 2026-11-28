"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  ChevronRight,
  FolderKanban,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Settings,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

interface AppShellProps {
  userName: string;
  userEmail: string;
  savedKeysCount?: number;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Projects", icon: FolderKanban },
  { href: "/new", label: "New Project", icon: Plus },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

function getRouteContext(pathname: string): {
  section: string;
  detail: string;
} {
  if (pathname === "/new") {
    return { section: "Wizard", detail: "4-Step Setup" };
  }
  if (pathname.startsWith("/projects/")) {
    return { section: "Workspace", detail: "Blueprint Inspector" };
  }
  if (pathname === "/settings") {
    return { section: "Account", detail: "Vault & Defaults" };
  }
  return { section: "Workspace", detail: "All Projects" };
}

function getInitials(name: string, email: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[parts.length - 1]![0]}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0]!.length >= 2) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  return (email.slice(0, 2) || "GF").toUpperCase();
}

export function AppShell({
  userName,
  userEmail,
  savedKeysCount = 0,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  // Clear pending indicator as soon as route commits
  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  // Global internal link detector so ANY in-page navigation lights up the top progress bar
  useEffect(() => {
    function handleDocumentClick(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target as HTMLElement | null;
      const anchor = target?.closest("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.target && anchor.target !== "_self") return;
      if (anchor.hasAttribute("download")) return;

      const rawHref = anchor.getAttribute("href");
      if (!rawHref || rawHref.startsWith("#")) return;

      try {
        const url = new URL(anchor.href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === pathname) return;
        setPendingHref(url.pathname);
      } catch {
        // Ignore malformed URLs
      }
    }

    document.addEventListener("click", handleDocumentClick, true);
    return () => {
      document.removeEventListener("click", handleDocumentClick, true);
    };
  }, [pathname]);

  // Safety fallback so a cancelled or interrupted navigation never leaves the bar spinning
  useEffect(() => {
    if (!pendingHref) return;
    const timeout = window.setTimeout(() => setPendingHref(null), 10000);
    return () => window.clearTimeout(timeout);
  }, [pendingHref]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  const displayName =
    userName.trim().split(/\s+/)[0] || userEmail.split("@")[0] || "Account";
  const initials = useMemo(
    () => getInitials(userName, userEmail),
    [userName, userEmail],
  );
  const routeContext = useMemo(() => getRouteContext(pathname), [pathname]);

  const isNavigating = Boolean(pendingHref && pendingHref !== pathname);

  return (
    <div className="relative min-h-screen bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/90 backdrop-blur-xl">
          {/* Persistent top-edge route transition progress bar */}
          <div className="relative h-[2.5px] w-full overflow-hidden bg-transparent">
            {(isNavigating || signingOut) && (
              <div className="animate-route-bar h-full w-1/2 rounded-full bg-gradient-to-r from-primary/35 via-primary to-primary-hover" />
            )}
          </div>

          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            {/* Left: Brand + Context Breadcrumb */}
            <div className="flex min-w-0 items-center gap-3">
              <Link
                href="/dashboard"
                onClick={() => {
                  if (pathname !== "/dashboard") setPendingHref("/dashboard");
                }}
                className="group flex min-w-0 items-center gap-2.5"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground shadow-xs transition-transform duration-200 group-hover:scale-105">
                  <Sparkles className="h-4 w-4" />
                </span>
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                    GraphFlow
                  </span>
                  <span className="hidden rounded border border-primary/25 bg-accent/60 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wider text-accent-foreground sm:inline-block">
                    Studio
                  </span>
                </div>
              </Link>

              <span
                aria-hidden="true"
                className="hidden h-5 w-px bg-border xl:block"
              />

              <div className="hidden items-center gap-1.5 text-xs xl:flex">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full transition-colors",
                    isNavigating
                      ? "animate-pulse bg-primary"
                      : "bg-primary/80",
                  )}
                />
                <span className="text-muted-foreground">
                  {routeContext.section}
                </span>
                <ChevronRight className="h-3 w-3 text-muted-foreground/60" />
                <span className="font-medium text-foreground">
                  {routeContext.detail}
                </span>
                {isNavigating && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded-full border border-primary/30 bg-accent/70 px-2 py-0.5 font-mono text-[10px] text-accent-foreground">
                    <Loader2 className="h-2.5 w-2.5 animate-spin text-primary" />
                    Loading
                  </span>
                )}
              </div>
            </div>

            {/* Center: Detailed Segmented Navigation Rail */}
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 rounded-xl border border-border bg-secondary/45 p-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard" ||
                      pathname.startsWith("/projects/")
                    : pathname === item.href;
                const isPending =
                  pendingHref === item.href ||
                  (item.href === "/dashboard" &&
                    Boolean(pendingHref?.startsWith("/projects/")))
                    ? !isActive
                    : false;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (pathname !== item.href) setPendingHref(item.href);
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-all",
                      isActive
                        ? "border border-border/90 bg-card text-foreground shadow-xs"
                        : isPending
                          ? "border border-primary/30 bg-accent/60 text-accent-foreground"
                          : "border border-transparent text-muted-foreground hover:bg-card/50 hover:text-foreground",
                    )}
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <Icon
                        className={cn(
                          "h-3.5 w-3.5",
                          isActive ? "text-primary" : "opacity-80",
                        )}
                      />
                    )}
                    <span>{item.label}</span>
                    {item.href === "/settings" && savedKeysCount > 0 && (
                      <span
                        aria-hidden="true"
                        className="h-1.5 w-1.5 rounded-full bg-primary"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Vault Status + User Identity Pill + Theme + Sign Out */}
            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/settings"
                onClick={() => {
                  if (pathname !== "/settings") setPendingHref("/settings");
                }}
                title={
                  savedKeysCount > 0
                    ? `${savedKeysCount} encrypted API key(s) in vault`
                    : "Configure encrypted API key vault"
                }
                className={cn(
                  "hidden h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors lg:inline-flex",
                  savedKeysCount > 0
                    ? "border-primary/30 bg-accent/60 text-accent-foreground hover:bg-accent"
                    : "border-border bg-secondary/40 text-muted-foreground hover:border-[var(--border-strong)] hover:text-foreground",
                )}
              >
                {savedKeysCount > 0 ? (
                  <Lock className="h-3 w-3 text-primary" />
                ) : (
                  <KeyRound className="h-3 w-3" />
                )}
                <span>
                  {savedKeysCount > 0
                    ? `${savedKeysCount} ${savedKeysCount === 1 ? "Key" : "Keys"}`
                    : "Add Key"}
                </span>
              </Link>

              <Link
                href="/settings"
                onClick={() => {
                  if (pathname !== "/settings") setPendingHref("/settings");
                }}
                title={`${userName} (${userEmail}) — Edit profile & preferences`}
                className="hidden h-9 items-center gap-2 rounded-lg border border-border bg-card/80 pl-1.5 pr-2.5 text-xs transition-colors hover:border-[var(--border-strong)] hover:bg-secondary/60 sm:inline-flex"
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-primary/35 bg-accent font-mono text-[10px] font-bold text-accent-foreground">
                  {initials}
                </span>
                <span className="max-w-[110px] truncate font-medium text-foreground">
                  {displayName}
                </span>
              </Link>

              <ThemeToggle />

              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={signingOut}
                onClick={handleSignOut}
                className="h-9 px-2.5 text-xs text-muted-foreground hover:text-foreground"
              >
                {signingOut ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LogOut className="h-3.5 w-3.5" />
                )}
                <span className="hidden sm:inline">Sign Out</span>
              </Button>
            </div>
          </div>

          {/* Mobile Navigation Bar */}
          <nav
            aria-label="Mobile navigation"
            className="flex items-center justify-around gap-1.5 border-t border-border bg-card/70 px-3 py-2 md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard" ||
                    pathname.startsWith("/projects/")
                  : pathname === item.href;
              const isPending =
                (pendingHref === item.href ||
                  (item.href === "/dashboard" &&
                    Boolean(pendingHref?.startsWith("/projects/")))) &&
                !isActive;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (pathname !== item.href) setPendingHref(item.href);
                  }}
                  className={cn(
                    "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "border border-border bg-secondary text-foreground shadow-xs"
                      : isPending
                        ? "border border-primary/30 bg-accent/60 text-accent-foreground"
                        : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <Icon
                      className={cn(
                        "h-3.5 w-3.5",
                        isActive ? "text-primary" : "opacity-80",
                      )}
                    />
                  )}
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </header>

        <main
          key={pathname}
          className="animate-page-enter mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-8 sm:py-10 xl:max-w-7xl"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
