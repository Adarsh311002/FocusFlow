import { describe, expect, it } from 'vitest';

import { createClientAddress, PROXY_SECRET_HEADER } from './client-address.js';

const SECRET = 'a-shared-secret-of-at-least-32-characters';

const request = (headers: Record<string, string | string[]>, ip = '3.110.225.48') => ({
  ip,
  socket: { remoteAddress: '100.64.0.3' },
  headers,
});

describe('createClientAddress (DP3)', () => {
  const resolve = createClientAddress(SECRET);

  it('believes the visitor Vercel names when the secret matches', () => {
    expect(
      resolve(request({ [PROXY_SECRET_HEADER]: SECRET, 'x-vercel-forwarded-for': '203.0.113.9' })),
    ).toBe('203.0.113.9');
    expect(
      resolve(
        request({
          [PROXY_SECRET_HEADER]: SECRET,
          'x-vercel-forwarded-for': ' 2001:db8::1 , 198.51.100.4',
        }),
      ),
    ).toBe('2001:db8::1');
  });

  it('ignores the Vercel header without the secret or with a wrong one', () => {
    expect(resolve(request({ 'x-vercel-forwarded-for': '8.8.8.8' }))).toBe('3.110.225.48');
    expect(
      resolve(request({ [PROXY_SECRET_HEADER]: 'wrong', 'x-vercel-forwarded-for': '8.8.8.8' })),
    ).toBe('3.110.225.48');
    expect(
      resolve(
        request({
          [PROXY_SECRET_HEADER]: `${SECRET}x`,
          'x-vercel-forwarded-for': '8.8.8.8',
        }),
      ),
    ).toBe('3.110.225.48');
  });

  it('falls back to req.ip when the named visitor is missing or not an address', () => {
    expect(resolve(request({ [PROXY_SECRET_HEADER]: SECRET }))).toBe('3.110.225.48');
    expect(
      resolve(request({ [PROXY_SECRET_HEADER]: SECRET, 'x-vercel-forwarded-for': 'not-an-ip' })),
    ).toBe('3.110.225.48');
  });

  it('never believes the Vercel header when no secret is configured', () => {
    const plain = createClientAddress(undefined);
    expect(
      plain(request({ [PROXY_SECRET_HEADER]: SECRET, 'x-vercel-forwarded-for': '8.8.8.8' })),
    ).toBe('3.110.225.48');
  });

  it('uses the socket address when Express has no ip', () => {
    const noIp = { socket: { remoteAddress: '100.64.0.3' }, headers: {} };
    expect(resolve(noIp)).toBe('100.64.0.3');
  });
});
