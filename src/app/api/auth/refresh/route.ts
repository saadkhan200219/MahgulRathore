import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyRefreshToken, signAccessToken } from "@/lib/jwt";
import { authCookieBase, ACCESS_COOKIE_MAX_AGE } from "@/lib/auth-cookies";

// Returns a fresh access token for the refresh cookie, or an error message.
async function mintAccessToken(req: NextRequest): Promise<{ accessToken: string } | { error: string }> {
  const refreshToken = req.cookies.get("refreshToken")?.value;
  if (!refreshToken) return { error: "No refresh token" };

  try {
    verifyRefreshToken(refreshToken);

    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: { select: { id: true, email: true, role: true, isActive: true } } },
    });
    if (!stored || stored.expiresAt < new Date()) return { error: "Refresh token expired" };

    // The new access token carries the user's CURRENT account state, never what was true when
    // they logged in: a deactivated account stops here, and a role change takes effect.
    if (!stored.user.isActive) {
      await prisma.refreshToken.deleteMany({ where: { userId: stored.user.id } });
      return { error: "Account is inactive" };
    }

    return {
      accessToken: signAccessToken({
        userId: stored.user.id,
        email: stored.user.email,
        role: stored.user.role,
      }),
    };
  } catch {
    return { error: "Invalid refresh token" };
  }
}

export async function POST(req: NextRequest) {
  const result = await mintAccessToken(req);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 401 });

  const res = NextResponse.json({ accessToken: result.accessToken });
  res.cookies.set("accessToken", result.accessToken, { ...authCookieBase, maxAge: ACCESS_COOKIE_MAX_AGE });
  return res;
}

// Used by proxy.ts when a page request arrives with an expired access cookie but a still-valid
// refresh cookie: renew the session, then send the visitor back to the page they asked for
// instead of bouncing a logged-in user to the login screen.
export async function GET(req: NextRequest) {
  const next = req.nextUrl.searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : "/";

  const result = await mintAccessToken(req);
  if ("error" in result) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set("redirect", safeNext);
    return NextResponse.redirect(loginUrl);
  }

  const res = NextResponse.redirect(new URL(safeNext, req.url));
  res.cookies.set("accessToken", result.accessToken, { ...authCookieBase, maxAge: ACCESS_COOKIE_MAX_AGE });
  return res;
}
