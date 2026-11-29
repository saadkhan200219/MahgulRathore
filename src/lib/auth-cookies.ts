// Shared cookie options for the auth cookies. `secure` is on in production so the tokens are only
// ever sent over HTTPS (the live site is HTTPS-only); local `next dev` on http still works.
export const authCookieBase = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export const ACCESS_COOKIE_MAX_AGE = 15 * 60;
export const REFRESH_COOKIE_MAX_AGE = 7 * 24 * 60 * 60;
