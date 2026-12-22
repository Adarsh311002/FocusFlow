import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';

import type { Request } from 'express';

// The visitor's address for rate limiting (DP3, docs/deployment/vercel.md).
//
// Requests to the API arrive two ways in the hosted setup:
//  - Straight to Railway (live sockets, or anyone calling the API address). Railway replaces
//    any X-Forwarded-For a caller sends with "visitor, Railway edge", so Express with
//    `trust proxy` = TRUST_PROXY_HOPS (2) finds the visitor in `req.ip`.
//  - Through Vercel's `/api` rewrite. There `req.ip` is Vercel's own server, shared by every
//    visitor, and the visitor is in `x-vercel-forwarded-for`, which Vercel overwrites with the
//    address it saw. A direct caller can send that header too, so it is believed only when the
//    request also carries the secret Vercel adds on the rewrite (TRUSTED_PROXY_SECRET).

export const PROXY_SECRET_HEADER = 'x-ff-proxy-secret';
const VERCEL_CLIENT_HEADER = 'x-vercel-forwarded-for';

type RequestLike = {
  readonly ip?: string | undefined;
  readonly socket: { readonly remoteAddress?: string | undefined };
  readonly headers: Request['headers'];
};

const single = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

const sameSecret = (given: string, expected: Buffer): boolean => {
  const actual = Buffer.from(given, 'utf8');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
};

/** Builds the address resolver; without a secret it is simply `req.ip`. */
export const createClientAddress = (
  trustedProxySecret: string | undefined,
): ((req: RequestLike) => string) => {
  const expected =
    trustedProxySecret === undefined ? undefined : Buffer.from(trustedProxySecret, 'utf8');

  return (req) => {
    const fallback = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    if (expected === undefined) {
      return fallback;
    }
    const secret = single(req.headers[PROXY_SECRET_HEADER]);
    if (secret === undefined || !sameSecret(secret, expected)) {
      return fallback;
    }
    const visitor = single(req.headers[VERCEL_CLIENT_HEADER])?.split(',')[0]?.trim();
    return visitor !== undefined && isIP(visitor) !== 0 ? visitor : fallback;
  };
};
