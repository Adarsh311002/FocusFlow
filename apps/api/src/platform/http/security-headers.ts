import type { RequestHandler } from 'express';

/**
 * Security headers for every API response. The API only ever answers JSON, so the
 * policy is the strictest one: nothing may be loaded, framed or sniffed, and no
 * response (tokens, the user's own data) may be stored by a browser or shared cache.
 * HSTS is sent only in production, where the API is reached over HTTPS; locally it
 * would pin `localhost` to HTTPS in the developer's browser.
 */
export const createSecurityHeaders = ({ hsts }: { hsts: boolean }): RequestHandler => {
  const headers: readonly (readonly [string, string])[] = [
    ['Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"],
    ['X-Content-Type-Options', 'nosniff'],
    ['X-Frame-Options', 'DENY'],
    ['Referrer-Policy', 'no-referrer'],
    ['Cross-Origin-Opener-Policy', 'same-origin'],
    ['Cache-Control', 'no-store'],
    ...(hsts
      ? ([['Strict-Transport-Security', 'max-age=31536000; includeSubDomains']] as const)
      : []),
  ];

  return (_req, res, next) => {
    for (const [name, value] of headers) {
      res.setHeader(name, value);
    }
    next();
  };
};
