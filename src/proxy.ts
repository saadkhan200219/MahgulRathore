import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

const ACCESS_SECRET = new TextEncoder().encode(process.env.JWT_ACCESS_SECRET!);

async function verifyToken(token: string) {
  try {
    const { payload } = await jwtVerify(token, ACCESS_SECRET, { algorithms: ["HS256"] });
    return payload;
  } catch {
    return null;
  }
}

// No valid access cookie. If a refresh cookie exists the visitor is still logged in (the access
// cookie only lives 15 minutes), so renew the session and come back; otherwise go to login.
function redirectToLogin(req: NextRequest, pathname: string, hasValidToken = false) {
  if (!hasValidToken && req.cookies.get("refreshToken")?.value) {
    const refreshUrl = new URL("/api/auth/refresh", req.url);
    refreshUrl.searchParams.set("next", pathname + req.nextUrl.search);
    return NextResponse.redirect(refreshUrl);
  }
  const loginUrl = new URL("/login", req.url);
  loginUrl.searchParams.set("redirect", pathname);
  return NextResponse.redirect(loginUrl);
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get("accessToken")?.value;
  const payload = token ? await verifyToken(token) : null;

  // Protect /admin/*
  if (pathname.startsWith("/admin")) {
    if (!payload || payload.role !== "ADMIN") {
      return redirectToLogin(req, pathname, !!payload);
    }
  }

  // Protect /profile/* and /orders/* — any logged-in user (customer or admin)
  if (pathname.startsWith("/profile") || pathname.startsWith("/orders")) {
    if (!payload) {
      return redirectToLogin(req, pathname);
    }
  }

  // Protect /checkout — any logged-in user, preserve intent through login
  if (pathname === "/checkout") {
    if (!payload) {
      return redirectToLogin(req, pathname);
    }
  }

  // Redirect logged-in users away from /login and /register
  if (pathname === "/login" || pathname === "/register") {
    if (payload) {
      const redirectParam = req.nextUrl.searchParams.get("redirect");
      // Same-site paths only — otherwise ?redirect=https://evil.example would be an open redirect.
      const safe =
        redirectParam && redirectParam.startsWith("/") && !redirectParam.startsWith("//") && !redirectParam.startsWith("/\\")
          ? redirectParam
          : null;
      const dest = safe || (payload.role === "ADMIN" ? "/admin/dashboard" : "/");
      return NextResponse.redirect(new URL(dest, req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/profile/:path*",
    "/orders/:path*",
    "/checkout",
    "/login",
    "/register",
  ],
};
