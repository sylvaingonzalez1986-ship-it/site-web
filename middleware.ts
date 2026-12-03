import { getAgeGateSecret, isReadOnlyStorefrontPreview } from "@/lib/storefront-preview-mode";
import { verifyArenaBetaRequest, type ArenaSessionCookie } from "@/lib/arena-beta-request";
import { NextResponse, type NextRequest } from "next/server";
import { isArenaPrelaunch, isArenaActivityApi, getArenaClosedPageMode, ARENA_OPENING_AT, ARENA_OPENING_MESSAGE } from "@/lib/arena-opening";
import { isPioneerPackPrelaunch, PIONEER_PACK_OPENING_AT, PIONEER_PACK_OPENING_MESSAGE } from "@/lib/pioneer-pack";
import { ADMIN_COOKIE_NAME } from "@/lib/admin-auth";
import { getStoredAdminSession } from "@/lib/admin-session-store";
import { getSupabasePublicOrigin } from "@/lib/supabase-public-origin";
import { sanitizeNextPath } from "@/lib/safe-next-path";
import { SITE_UI_PATHNAME_HEADER } from "@/lib/site-ui-preview";

const MUTATIVE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const AGE_GATE_COOKIE_NAME = "age_verified";
const CRAWLER_USER_AGENT_PATTERN =
  /(googlebot|bingbot|duckduckbot|yandex(bot)?|baiduspider|facebookexternalhit|twitterbot|linkedinbot|slurp|applebot|pinterestbot|discordbot|whatsapp|petalbot|ahrefsbot|semrushbot|oai-searchbot|gptbot|chatgpt-user|claude-searchbot|claude-user|claudebot|perplexitybot|perplexity-user)/i;

const VIVA_ORIGIN = "https://www.vivapayments.com";

function buildCspHeader(nonce: string): string {
  const isProd = process.env.NODE_ENV === "production";
  const devConnectSources = isProd ? "" : " ws:";
  const supabaseOrigin = getSupabasePublicOrigin();
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' ${VIVA_ORIGIN}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${supabaseOrigin} https://static.wixstatic.com https://files.cdn.printful.com https://s2.coinmarketcap.com/static/img/coins/64x64/`,
    `media-src 'self' blob: ${supabaseOrigin}`,
    `font-src 'self' data:`,
    `connect-src 'self'${devConnectSources} ${supabaseOrigin} ${VIVA_ORIGIN}`,
    `frame-src ${VIVA_ORIGIN} ${supabaseOrigin}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    ...(isProd ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}

async function isAdminAuthorized(request: NextRequest): Promise<boolean> {
  try {
    const token = request.cookies.get(ADMIN_COOKIE_NAME)?.value;
    return Boolean(await getStoredAdminSession(token));
  } catch {
    return false;
  }
}

function hasCustomerSession(request: NextRequest): boolean {
  return request.cookies
    .getAll()
    .some((cookie) => {
      if (!cookie.name.startsWith("sb-")) {
        return false;
      }

      // Accept only real Supabase session cookies:
      // sb-<project-ref>-auth-token
      // sb-<project-ref>-auth-token.0 / .1 / ...
      if (!/^sb-[a-z0-9-]+-auth-token(?:\.\d+)?$/i.test(cookie.name)) {
        return false;
      }

      const value = (cookie.value ?? "").trim().toLowerCase();
      if (!value || value === "deleted" || value === "null" || value === "undefined") {
        return false;
      }

      return true;
    });
}

let cachedAgeGateKeyPromise: Promise<CryptoKey> | null = null;

function getAgeGateSigningKey(): Promise<CryptoKey> {
  if (!cachedAgeGateKeyPromise) {
    const secret = getAgeGateSecret();
    cachedAgeGateKeyPromise = crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
  }
  return cachedAgeGateKeyPromise;
}

async function verifyAgeGateCookie(request: NextRequest): Promise<boolean> {
  const value = request.cookies.get(AGE_GATE_COOKIE_NAME)?.value ?? "";
  if (!value.startsWith("true.")) {
    return false;
  }
  const receivedSig = value.slice(5);
  if (receivedSig.length !== 16) {
    return false;
  }
  try {
    const key = await getAgeGateSigningKey();
    const sigBuf = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("age_verified:true"));
    const expectedSig = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 16);
    return receivedSig === expectedSig;
  } catch {
    return false;
  }
}

export function isRecognizedCrawlerUserAgent(userAgent: string | null | undefined): boolean {
  return CRAWLER_USER_AGENT_PATTERN.test(userAgent ?? "");
}

function isCrawlerRequest(request: NextRequest): boolean {
  return isRecognizedCrawlerUserAgent(request.headers.get("user-agent"));
}

function isDocumentNavigationRequest(request: NextRequest): boolean {
  if (request.method !== "GET") {
    return false;
  }

  const secFetchDest = request.headers.get("sec-fetch-dest");
  if (secFetchDest === "document") {
    return true;
  }

  const accept = request.headers.get("accept") || "";
  return accept.includes("text/html");
}

export function shouldEnforceAgeGate(pathname: string): boolean {
  return (
    pathname === "/" ||
    pathname === "/profil" ||
    pathname.startsWith("/compte") ||
    pathname.startsWith("/bete-de-concours") ||
    pathname.startsWith("/arene") ||
    pathname.startsWith("/boutique") ||
    pathname.startsWith("/blog")
  );
}

export function shouldValidateMutativeOrigin(pathname: string, method: string): boolean {
  if (!MUTATIVE_METHODS.has(method)) {
    return false;
  }

  return (
    pathname.startsWith("/api/admin") ||
    pathname.startsWith("/api/account") ||
    pathname.startsWith("/api/contest") ||
    pathname.startsWith("/api/arena") ||
    (pathname.startsWith("/api/checkout") && pathname !== "/api/checkout/viva/webhook")
  );
}

export function isAdminRestrictedPage(pathname: string): boolean {
  return pathname.startsWith("/admin") || pathname === "/dev/placard" || pathname.startsWith("/dev/placard/");
}

function isValidOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // For mutative requests, a missing Origin header is suspicious (non-browser client
    // or very old browser). Allow only for webhook endpoints that receive server-to-server
    // calls. For everything else, require the header on mutative methods.
    if (MUTATIVE_METHODS.has(request.method)) {
      return false;
    }
    return true;
  }

  try {
    const originHost = new URL(origin).host;
    const requestHost = request.headers.get("host") || "";
    return originHost === requestHost;
  } catch {
    return false;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const cspHeader = buildCspHeader(nonce);
  const refreshedArenaCookies: ArenaSessionCookie[] = [];
  const secure = <T extends NextResponse>(response: T): T => {
    for (const cookie of refreshedArenaCookies) response.cookies.set(cookie.name, cookie.value, cookie.options);
    response.headers.set("Content-Security-Policy", cspHeader);
    if (pathname.startsWith("/paiement")) {
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
      response.headers.set("Referrer-Policy", "no-referrer");
    }
    if (response.status === 307 && response.headers.has("Location")
      && (pathname === "/age-gate" || shouldEnforceAgeGate(pathname))) {
      response.headers.set("Cache-Control", "private, no-store, max-age=0");
    }
    return response;
  };
  if (isReadOnlyStorefrontPreview() && MUTATIVE_METHODS.has(request.method) &&
      pathname !== "/api/age-gate/verify") {
    return secure(NextResponse.json({ error: "Aperçu en lecture seule." }, { status: 405 }));
  }
  if (process.env.NODE_ENV !== "development" && /^\/dev\/tirage-mensuel\/?$/.test(pathname)) {
    return secure(new NextResponse(null, { status: 404 }));
  }
  const customerAuthenticated = hasCustomerSession(request);
  const ageVerified = await verifyAgeGateCookie(request);
  const isCrawler = isCrawlerRequest(request);
  const isDocumentNavigation = isDocumentNavigationRequest(request);

  const isAdminPage = isAdminRestrictedPage(pathname);
  const isAdminApi = pathname.startsWith("/api/admin");
  const isAdminLoginPage = pathname === "/admin/login";
  const isAdminLoginApi = pathname === "/api/admin/login";
  const isAdminLogoutApi = pathname === "/api/admin/logout";
  const needsAdminSessionCheck = isAdminPage || isAdminApi || isAdminLoginPage;
  const adminAuthorized = needsAdminSessionCheck
    ? await isAdminAuthorized(request)
    : false;

  const isProfilePage = pathname === "/profil";
  const isCustomerApi = pathname.startsWith("/api/account");
  const isAuthCallbackApi = pathname === "/api/auth/callback";
  const isCheckoutWebhookApi = pathname === "/api/checkout/viva/webhook";
  const isCustomerAuthApi =
    pathname === "/api/account/login" ||
    pathname === "/api/account/register" ||
    pathname === "/api/account/logout" ||
    pathname === "/api/account/password-reset/request" ||
    pathname === "/api/account/password-reset/confirm";
  const isAgeGatePage = pathname === "/age-gate";

  if (isAgeGatePage && ageVerified && isDocumentNavigation) {
    const nextPath = sanitizeNextPath(request.nextUrl.searchParams.get("next"));
    return secure(NextResponse.redirect(new URL(nextPath, request.url)));
  }

  if (
    !isAgeGatePage &&
    shouldEnforceAgeGate(pathname) &&
    isDocumentNavigation &&
    !ageVerified &&
    !isCrawler
  ) {
    const ageGateUrl = new URL("/age-gate", request.url);
    ageGateUrl.searchParams.set("next", `${pathname}${search}`);
    return secure(NextResponse.redirect(ageGateUrl));
  }

  if (shouldValidateMutativeOrigin(pathname, request.method) && !isValidOrigin(request)) {
    return secure(NextResponse.json({ error: "Requete refusee (origine invalide)." }, { status: 403 }));
  }

  const isPioneerClaim = pathname.replace(/\/+$/, "") === "/api/account/pioneer-pack" && request.method !== "GET" && request.method !== "HEAD";
  if (isPioneerClaim && isPioneerPackPrelaunch()) {
    return secure(NextResponse.json({ error: PIONEER_PACK_OPENING_MESSAGE, opensAt: PIONEER_PACK_OPENING_AT }, { status: 423, headers: { "Cache-Control": "private, no-store" } }));
  }

  const closedArenaMode = getArenaClosedPageMode(pathname);
  const closedArenaApi = isArenaActivityApi(pathname);
  if (isArenaPrelaunch() && (closedArenaMode || closedArenaApi)) {
    const betaAuthorized = await isAdminAuthorized(request) || (customerAuthenticated && await verifyArenaBetaRequest(request, refreshedArenaCookies));
    if (closedArenaApi && !betaAuthorized) {
      return secure(NextResponse.json({ error: ARENA_OPENING_MESSAGE, opensAt: ARENA_OPENING_AT }, { status: 423, headers: { "Cache-Control": "private, no-store" } }));
    }
    const closedMode = closedArenaMode;
    if (closedMode && !betaAuthorized) {
      const destination = new URL("/arene", request.url);
      destination.searchParams.set("mode", closedMode);
      destination.searchParams.set("ouverture", "1");
      const response = NextResponse.redirect(destination);
      response.headers.set("Cache-Control", "private, no-store");
      return secure(response);
    }
  }

  if (isAdminLoginApi || isAdminLogoutApi || isCustomerAuthApi || isAuthCallbackApi) {
    return secure(NextResponse.next());
  }

  if ((isAdminPage || isAdminApi) && !adminAuthorized && !isAdminLoginPage) {
    if (isAdminApi) {
      return secure(NextResponse.json({ error: "Non autorise." }, { status: 401 }));
    }

    const loginUrl = new URL("/admin/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return secure(NextResponse.redirect(loginUrl));
  }


  if ((isProfilePage || isCustomerApi) && !customerAuthenticated) {
    if (isCustomerApi) {
      return secure(NextResponse.json({ error: "Non autorise." }, { status: 401 }));
    }

    const loginUrl = new URL("/compte/connexion", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return secure(NextResponse.redirect(loginUrl));
  }

  if (
    pathname.startsWith("/api/checkout") &&
    !isCheckoutWebhookApi &&
    MUTATIVE_METHODS.has(request.method) &&
    !customerAuthenticated
  ) {
    return secure(NextResponse.json({ error: "Connexion requise." }, { status: 401 }));
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set(SITE_UI_PATHNAME_HEADER, pathname);
  requestHeaders.set("Content-Security-Policy", cspHeader);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  return secure(response);
}

export const config = {
  matcher: [
    "/((?!_next/|favicon\\.ico|app/|uploads/|robots\\.txt|sitemap\\.xml).*)",
  ],
};
