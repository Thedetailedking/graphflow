"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  FolderKanban,
  Loader2,
  LogOut,
  Plus,
  Settings,
  Sparkles,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { cn } from "@/lib/utils";

interface AppShellProps {
  userName: string;
  userEmail: string;
  children: React.ReactNode;
}

const NAV_ITEMS = [
  { href: "/dashboard", label: "Projects", icon: FolderKanban },
  { href: "/new", label: "New Project", icon: Plus },
  { href: "/settings", label: "Settings", icon: Settings },
] as const;

export function AppShell({ userName, userEmail, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    setPendingHref(null);
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/sign-out", { method: "POST" });
    } finally {
      router.push("/");
      router.refresh();
    }
  }

  const firstName =
    userName.trim().split(/\s+/)[0] || userEmail.split("@")[0] || "Account";

  const isNavigating = Boolean(pendingHref && pendingHref !== pathname);

  return (
    <div className="relative min-h-screen bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
          {/* Top-edge route transition progress bar */}
          <div className="relative h-0.5 w-full overflow-hidden">
            {(isNavigating || signingOut) && (
              <div className="animate-route-bar h-full w-1/2 bg-primary" />
            )}
          </div>

          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            <Link
              href="/dashboard"
              onClick={() => {
                if (pathname !== "/dashboard") setPendingHref("/dashboard");
              }}
              className="group flex min-w-0 items-center gap-2.5"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground transition-transform duration-200 group-hover:scale-105">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="truncate text-sm font-semibold tracking-tight text-foreground">
                GraphFlow
              </span>
            </Link>

            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-1 md:flex"
            >
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive =
                  item.href === "/dashboard"
                    ? pathname === "/dashboard" ||
                      pathname.startsWith("/projects/")
                    : pathname === item.href;
                const isPending = pendingHref === item.href && !isActive;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => {
                      if (pathname !== item.href) setPendingHref(item.href);
                    }}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors",
                      isActive
                        ? "bg-accent text-accent-foreground"
                        : "text-muted-foreground hover:bg-secondary/70 hover:text-foreground",
                    )}
                  >
                    {isPending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                    ) : (
                      <Icon className="h-3.5 w-3.5" />
                    )}
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <Link
                href="/settings"
                onClick={() => {
                  if (pathname !== "/settings") setPendingHref("/settings");
                }}
                title="Edit your profile name & preferences"
                className="hidden items-center gap-1.5 rounded-lg border border-border bg-secondary/40 px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-[var(--border-strong)] hover:text-foreground lg:inline-flex"
              >
                <User className="h-3 w-3 text-primary" />
                <span className="max-w-[120px] truncate">{firstName}</span>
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
            className="flex items-center justify-around gap-1 border-t border-border bg-card/60 px-3 py-2 md:hidden"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard" ||
                    pathname.startsWith("/projects/")
                  : pathname === item.href;
              const isPending = pendingHref === item.href && !isActive;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => {
                    if (pathname !== item.href) setPendingHref(item.href);
                  }}
                  className={cn(
                    "flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
                  ) : (
                    <Icon className="h-3.5 w-3.5" />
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
