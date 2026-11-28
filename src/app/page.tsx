import Link from "next/link";
import { Sparkles } from "lucide-react";
import { HeroLanding } from "@/components/wizard/hero-landing";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { getCurrentAuthSession } from "@/lib/insforge/server";

export default async function HomePage() {
  const session = await getCurrentAuthSession();
  const isSignedIn = Boolean(session);

  return (
    <div className="relative min-h-screen bg-architectural-grid">
      <div className="pointer-events-none fixed inset-0 bg-ambient-glow" />

      <div className="relative z-10 flex min-h-screen flex-col">
        <header className="sticky top-0 z-40 border-b border-border bg-background/85 backdrop-blur-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8 xl:max-w-7xl">
            <Link href="/" className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-primary/35 bg-accent text-accent-foreground">
                <Sparkles className="h-4 w-4" />
              </span>
              <span className="text-sm font-semibold tracking-tight text-foreground">
                GraphFlow
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <ThemeToggle />
              {isSignedIn ? (
                <>
                  <Button asChild variant="ghost" size="sm" className="h-9">
                    <Link href="/dashboard">My Projects</Link>
                  </Button>
                  <Button asChild size="sm" className="h-9">
                    <Link href="/new">New Setup</Link>
                  </Button>
                </>
              ) : (
                <>
                  <Button asChild variant="ghost" size="sm" className="h-9">
                    <Link href="/sign-in">Sign In</Link>
                  </Button>
                  <Button asChild size="sm" className="h-9">
                    <Link href="/sign-up">Start Free</Link>
                  </Button>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1">
          <HeroLanding
            primaryHref={isSignedIn ? "/new" : "/sign-up"}
            demoHref="/demo"
          />
        </main>

        <footer className="border-t border-border py-5 text-center text-xs text-muted-foreground">
          <div className="mx-auto max-w-6xl px-4 sm:px-8 xl:max-w-7xl">
            GraphFlow — Turn any app idea into a ready-to-build AI coding setup.
          </div>
        </footer>
      </div>
    </div>
  );
}
