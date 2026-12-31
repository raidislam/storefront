import type { CookieOptions, Request } from 'express';

// The __Host- prefix requires Secure, so local plain HTTP uses another name.
export const sessionCookieName = (production: boolean) =>
  production ? '__Host-sf_session' : 'sf_session';

export const sessionCookieOptions = (production: boolean): CookieOptions => ({
  httpOnly: true,
  secure: production,
  sameSite: 'lax',
  path: '/',
});

export function readSessionToken(request: Request, production: boolean): string | null {
  const value: unknown = request.cookies?.[sessionCookieName(production)];
  return typeof value === 'string' && value ? value : null;
}
