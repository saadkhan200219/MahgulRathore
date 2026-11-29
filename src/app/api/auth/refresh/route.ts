import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyRefreshToken, signAccessToken } from "@/lib/jwt";
import { authCookieBase, ACCESS_COOKIE_MAX_AGE } from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  const refreshToken = req.cookies.get("refreshToken")?.value;
  if (!refreshToken) {
    return NextResponse.json({ error: "No refresh token" }, { status: 401 });
  }

  try {
    verifyRefreshToken(refreshToken);

    const stored = await prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: { select: { id: true, email: true, role: true, isActive: true } } },
    });
    if (!stored || stored.expiresAt < new Date()) {
      return NextResponse.json({ error: "Refresh token expired" }, { status: 401 });
    }
    // The new access token carries the user's CURRENT account state, never what was true when
    // they logged in: a deactivated account stops here, and a role change takes effect.
    if (!stored.user.isActive) {
      await prisma.refreshToken.deleteMany({ where: { userId: stored.user.id } });
      return NextResponse.json({ error: "Account is inactive" }, { status: 401 });
    }

    const accessToken = signAccessToken({
      userId: stored.user.id,
      email: stored.user.email,
      role: stored.user.role,
    });

    const res = NextResponse.json({ accessToken });
    res.cookies.set("accessToken", accessToken, { ...authCookieBase, maxAge: ACCESS_COOKIE_MAX_AGE });

    return res;
  } catch {
    return NextResponse.json({ error: "Invalid refresh token" }, { status: 401 });
  }
}
