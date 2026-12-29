import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';

import { createSecurityHeaders } from './security-headers.js';

const run = (hsts: boolean): { headers: Map<string, string>; next: ReturnType<typeof vi.fn> } => {
  const headers = new Map<string, string>();
  const res = {
    setHeader: (name: string, value: string) => headers.set(name.toLowerCase(), value),
  } as unknown as Response;
  const next = vi.fn();
  createSecurityHeaders({ hsts })({} as Request, res, next);
  return { headers, next };
};

describe('createSecurityHeaders', () => {
  it('locks down every response and calls next', () => {
    const { headers, next } = run(false);
    expect(headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
    expect(headers.get('x-content-type-options')).toBe('nosniff');
    expect(headers.get('x-frame-options')).toBe('DENY');
    expect(headers.get('referrer-policy')).toBe('no-referrer');
    expect(headers.get('cache-control')).toBe('no-store');
    expect(next).toHaveBeenCalledOnce();
  });

  it('sends HSTS only when asked (production)', () => {
    expect(run(false).headers.has('strict-transport-security')).toBe(false);
    expect(run(true).headers.get('strict-transport-security')).toMatch(/max-age=31536000/);
  });
});
