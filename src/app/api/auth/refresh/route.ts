import { createRefreshAuthRouter } from "@insforge/sdk/ssr";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const baseUrl = (
    process.env.NEXT_PUBLIC_INSFORGE_URL ??
    process.env.INSFORGE_BASE_URL ??
    ""
  ).trim();

  const router = createRefreshAuthRouter({ baseUrl });
  return router.POST(request);
}
