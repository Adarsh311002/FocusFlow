import { Writable } from 'node:stream';

import { pino } from 'pino';
import { describe, expect, it } from 'vitest';

import { redactedPaths } from './logger.js';

const capture = (): { stream: Writable; lines: string[] } => {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk: Buffer, _encoding, done) {
      lines.push(chunk.toString('utf8'));
      done();
    },
  });
  return { stream, lines };
};

describe('logger redaction', () => {
  it('hides credentials and the Vercel proxy secret in request logs', () => {
    const { stream, lines } = capture();
    const logger = pino({ redact: { paths: redactedPaths, censor: '[redacted]' } }, stream);

    logger.info(
      {
        req: {
          headers: {
            authorization: 'Bearer abc',
            cookie: 'ff_refresh=xyz',
            'x-ff-proxy-secret': 'shared-secret-value',
            'x-vercel-forwarded-for': '203.0.113.9',
          },
        },
      },
      'request completed',
    );

    const line = lines.join('');
    expect(line).not.toContain('Bearer abc');
    expect(line).not.toContain('ff_refresh=xyz');
    expect(line).not.toContain('shared-secret-value');
    expect(line).toContain('203.0.113.9');
  });
});
