import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

/** Pages and APIs anyone may reach; everything else needs a signed-in account. */
const PUBLIC = new Set(["/login", "/signup", "/api/auth/login", "/api/auth/signup", "/api/auth/status", "/api/auth/logout"]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** The host the browser is on (behind a tunnel or reverse proxy, not the internal one). */
function publicHost(req: NextRequest) {
  return (req.headers.get("x-forwarded-host") ?? req.headers.get("host") ?? req.nextUrl.host).split(",")[0].trim().toLowerCase();
}

/**
 * CSRF guard. Browsers always send Origin (and Sec-Fetch-Site) on cross-origin POST / PATCH /
 * DELETE, so a page elsewhere, including another *.sanjaiarvinth.in site, can't make your
 * browser change anything here. Requests without those headers (curl, scripts) still need a session.
 */
function crossSite(req: NextRequest) {
  if (SAFE_METHODS.has(req.method)) return false;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "none") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host.toLowerCase() !== publicHost(req);
  } catch {
    return true; // "null" or garbage
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;

  if (pathname.startsWith("/api/") && crossSite(req)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  if (PUBLIC.has(pathname)) return NextResponse.next();

  // Signature + expiry here; the route handler also checks the account still exists.
  if (verifySessionToken(req.cookies.get(SESSION_COOKIE)?.value)) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  // Behind a tunnel or reverse proxy, req.nextUrl holds the internal address
  // (http://localhost:3000). Rebuild the public one from the forwarded headers.
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ?? req.nextUrl.protocol.replace(":", "");
  const url = new URL(`${proto === "https" ? "https" : "http"}://${publicHost(req)}/login`);
  if (pathname !== "/") url.searchParams.set("next", pathname);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|.*\\.(?:png|svg|ico|woff2?)$).*)"],
};
