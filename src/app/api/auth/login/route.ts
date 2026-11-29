import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { signAccessToken, signRefreshToken } from "@/lib/jwt";
import { authCookieBase, ACCESS_COOKIE_MAX_AGE, REFRESH_COOKIE_MAX_AGE } from "@/lib/auth-cookies";
import { count, hit, hitIp, reset, tooManyRequests } from "@/lib/rate-limit";
import { z } from "zod";

const schema = z.object({
  email: z.string().email().max(254),
  password: z.string().max(200),
});

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, password } = schema.parse(body);

    // Brute-force protection: at most 20 login attempts per IP and 10 failed attempts per account
    // in any 15 minutes.
    const failKey = `login:fail:${email.toLowerCase()}`;
    if (!hitIp(req, "login", 20, WINDOW_MS)) return tooManyRequests();
    if (count(failKey) >= MAX_FAILURES) return tooManyRequests();

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user || !user.isActive) {
      hit(failKey, MAX_FAILURES, WINDOW_MS);
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    const valid = await verifyPassword(password, user.password);
    if (!valid) {
      hit(failKey, MAX_FAILURES, WINDOW_MS);
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }
    reset(failKey);

    const payload = { userId: user.id, email: user.email, role: user.role };
    const accessToken = signAccessToken(payload);
    const refreshToken = signRefreshToken(payload);

    await prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: user.id,
        expiresAt: new Date(Date.now() + REFRESH_COOKIE_MAX_AGE * 1000),
      },
    });

    const res = NextResponse.json({
      accessToken,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    });

    res.cookies.set("accessToken", accessToken, { ...authCookieBase, maxAge: ACCESS_COOKIE_MAX_AGE });
    res.cookies.set("refreshToken", refreshToken, { ...authCookieBase, maxAge: REFRESH_COOKIE_MAX_AGE });

    return res;
  } catch (err) {
    if (err instanceof z.ZodError) {
      return NextResponse.json({ error: err.issues }, { status: 400 });
    }
    return NextResponse.json({ error: "Login failed" }, { status: 500 });
  }
}
