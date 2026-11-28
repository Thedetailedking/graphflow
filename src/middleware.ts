import { NextResponse, type NextRequest } from "next/server";
import {
  DEFAULT_ACCESS_TOKEN_COOKIE,
  DEFAULT_REFRESH_TOKEN_COOKIE,
  updateSession,
} from "@insforge/sdk/ssr/middleware";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/new",
  "/projects",
  "/settings",
  "/complete-profile",
];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export async function middleware(request: NextRequest) {
  const response = NextResponse.next({ request });
  const baseUrl = (
    process.env.NEXT_PUBLIC_INSFORGE_URL ??
    process.env.INSFORGE_BASE_URL ??
    ""
  ).trim();
  const anonKey = (
    process.env.NEXT_PUBLIC_INSFORGE_ANON_KEY ??
    process.env.INSFORGE_ANON_KEY ??
    ""
  ).trim();

  let hasActiveSession =
    Boolean(request.cookies.get(DEFAULT_ACCESS_TOKEN_COOKIE)?.value) ||
    Boolean(request.cookies.get(DEFAULT_REFRESH_TOKEN_COOKIE)?.value);

  if (baseUrl && anonKey && hasActiveSession) {
    try {
      const updated = await updateSession({
        baseUrl,
        anonKey,
        requestCookies: request.cookies,
        responseCookies: response.cookies,
      });
      if (updated.error && !updated.accessToken) {
        hasActiveSession = false;
      }
    } catch {
      // Allow server components / API routes to perform authoritative check
    }
  }

  if (isProtectedPath(request.nextUrl.pathname) && !hasActiveSession) {
    const signInUrl = new URL("/sign-in", request.url);
    signInUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(signInUrl);
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
