import { createRefreshAuthRouter } from "@insforge/sdk/ssr";
import {
  getInsForgeAnonKey,
  getInsForgeBaseUrl,
} from "@/lib/insforge/server";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const router = createRefreshAuthRouter({
    baseUrl: getInsForgeBaseUrl(),
    anonKey: getInsForgeAnonKey(),
  });
  return router.POST(request);
}
