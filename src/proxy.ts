import { NextResponse, type NextRequest } from "next/server";
import { kqReleaseFreezeBlocks } from "@/lib/kq-release-freeze";

/** Supported Next entry point next to src/app. Do not activate other site
 * policy changes during a game cutover. */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (process.env.KQ_RELEASE_FREEZE !== "true" || !kqReleaseFreezeBlocks(pathname, request.method)) {
    return NextResponse.next();
  }
  const headers = { "Cache-Control": "private, no-store", "Retry-After": "120" };
  const error = "Kanab Quest est en maintenance. Réessaie dans quelques minutes.";
  return pathname.startsWith("/api/")
    ? NextResponse.json({ error, code: "kq_release_freeze" }, { status: 503, headers })
    : new NextResponse(error, { status: 503, headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" } });
}

export const config = {
  matcher: [
    "/api/arena/:path*", "/api/admin/arena/:path*", "/api/admin/placard/:path*",
    "/arene/placard/:path*", "/dev/placard/:path*",
    "/api/cron/lot-league", "/api/cron/placard-crypto", "/api/cron/placard-online",
    "/api/account/order-cash-rewards", "/api/contest/producer-rewards", "/api/contest/badges/claim",
  ],
};
