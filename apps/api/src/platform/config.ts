import { z } from 'zod';

const appEnvSchema = z.enum(['development', 'test', 'production']);
const logLevelSchema = z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']);
const requiredUrl = z.string().min(1, 'must be a non-empty connection string');
/** A duration in milliseconds: 100 ms (tests) to 10 minutes. */
const durationMs = z.coerce.number().int().min(100).max(600_000);

/** The local development token (also in infra/compose.yaml); refused in production. */
export const DEV_AI_INTERNAL_TOKEN = 'local-dev-internal-token-change-me';

export type JwtSigningKey = { readonly kid: string; readonly secret: string };

const MIN_JWT_SECRET_LENGTH = 32;

/**
 * "kid:secret" pairs, comma-separated. The first pair is the active signing key;
 * every pair is accepted for verification, so a new key can be deployed ahead of a
 * rotation and the old one removed once nothing still holds a token signed with it.
 */
const jwtAccessSecretsSchema = z
  .string()
  .min(1, 'must contain at least one "kid:secret" pair')
  .transform((raw, ctx): JwtSigningKey[] => {
    const keys: JwtSigningKey[] = [];
    const seenKids = new Set<string>();

    for (const entry of raw.split(',')) {
      const pair = entry.trim();
      if (pair.length === 0) {
        continue;
      }

      const separatorIndex = pair.indexOf(':');
      if (separatorIndex <= 0) {
        ctx.addIssue({ code: 'custom', message: `"${pair}" is not in "kid:secret" form` });
        return z.NEVER;
      }

      const kid = pair.slice(0, separatorIndex);
      const secret = pair.slice(separatorIndex + 1);

      if (secret.length < MIN_JWT_SECRET_LENGTH) {
        ctx.addIssue({
          code: 'custom',
          message: `the secret for key "${kid}" must be at least ${MIN_JWT_SECRET_LENGTH} characters`,
        });
        return z.NEVER;
      }
      if (seenKids.has(kid)) {
        ctx.addIssue({ code: 'custom', message: `key id "${kid}" is duplicated` });
        return z.NEVER;
      }
      seenKids.add(kid);
      keys.push({ kid, secret });
    }

    if (keys.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'must contain at least one "kid:secret" pair' });
      return z.NEVER;
    }

    return keys;
  });

const configSchema = z
  .object({
    APP_ENV: appEnvSchema.default('development'),
    // Loopback by default so a development API is not exposed on the local network;
    // a container or production deployment sets HOST=0.0.0.0 explicitly.
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3000),
    LOG_LEVEL: logLevelSchema.default('info'),
    DATABASE_URL: requiredUrl,
    REDIS_URL: requiredUrl,
    REDIS_KEY_PREFIX: z.string().min(1).default('ff:'),
    SHUTDOWN_TIMEOUT_MS: z.coerce.number().int().min(1).max(120_000).default(10_000),
    // The PostgreSQL pool: how many connections one process may hold, and how long a request
    // waits for a free one before it fails. A page load fires many requests at once.
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(20),
    DATABASE_CONNECT_TIMEOUT_MS: durationMs.default(5_000),

    // Hosted deployment (docs/deployment/vercel.md). The web origins that may open a live
    // connection from another address (comma-separated; empty = same origin only), and how
    // many reverse proxies stand in front of HTTP requests.
    WEB_ORIGINS: z
      .string()
      .default('')
      .transform((raw) =>
        raw
          .split(',')
          .map((entry) => entry.trim())
          .filter((entry) => entry !== ''),
      )
      .pipe(z.array(z.url({ protocol: /^https?$/ }).transform((url) => new URL(url).origin))),
    TRUST_PROXY_HOPS: z.coerce.number().int().min(1).max(5).default(1),
    // Shared with the Vercel rewrite, which sends it as `x-ff-proxy-secret`; only then is the
    // visitor address Vercel forwards believed (client-address.ts). Unset = never believed.
    TRUSTED_PROXY_SECRET: z.preprocess(
      (raw) => (raw === '' ? undefined : raw),
      z.string().min(32).optional(),
    ),

    // Auth (Phase 1, docs/architecture/auth.md).
    JWT_ACCESS_SECRETS: jwtAccessSecretsSchema,
    JWT_ISSUER: z.string().min(1).default('focus-flow'),
    JWT_AUDIENCE: z.string().min(1).default('focus-flow'),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3_600).default(900),
    REFRESH_TOKEN_TTL_SECONDS: z.coerce
      .number()
      .int()
      .min(3_600)
      .max(31_536_000)
      .default(2_592_000),
    REFRESH_OVERLAP_SECONDS: z.coerce.number().int().min(5).max(120).default(20),

    // Real-time foundation (Phase 3, docs/architecture/redis-keys.md). All durations are
    // configurable so tests can run the same code with short intervals.
    /** Fixed instance id; normally unset, so every process start is a new instance. */
    INSTANCE_ID: z.uuid().optional(),
    INSTANCE_HEARTBEAT_MS: durationMs.default(10_000),
    /** An instance whose last heartbeat is older than this is dead. */
    INSTANCE_TTL_MS: durationMs.default(30_000),
    /** Socket.IO ping settings: a silently dropped client is detected within their sum. */
    SOCKET_PING_INTERVAL_MS: durationMs.default(10_000),
    SOCKET_PING_TIMEOUT_MS: durationMs.default(10_000),
    /**
     * What this process runs (I7): `all` (HTTP + Socket.IO + workers, the normal mode),
     * `api` (no workers) or `worker` (workers only, no HTTP listener).
     */
    ROLE: z.enum(['all', 'api', 'worker']).default('all'),
    RECONCILER_INTERVAL_MS: durationMs.default(30_000),

    // Solo Focus (Phase 4B). The reconnect grace is 60 s by decision (D14/15/35); it is
    // configurable only so tests can run the same jobs quickly.
    FOCUS_GRACE_MS: durationMs.default(60_000),

    // HTTP rate limiting (Phase 9). Always on in production; tests and the e2e stack turn it off.
    HTTP_RATE_LIMIT: z.enum(['on', 'off']).default('on'),
    // Live sockets per user (R4, S2): every tab and device holds one.
    SOCKET_MAX_PER_USER: z.coerce.number().int().min(1).max(1_000).default(20),

    // Rooms (Phase 6, M6, M7). How long a knock waits for the host, and the safety limit
    // of people present in one room at once (D12).
    KNOCK_TTL_MS: durationMs.default(120_000),
    ROOM_MAX_PRESENT: z.coerce.number().int().min(1).max(10_000).default(50),

    // AI (Wave 5, AI4): the internal Python service and the token both sides share.
    AI_SERVICE_URL: z.url().default('http://127.0.0.1:8000'),
    AI_INTERNAL_TOKEN: z.string().min(16).default(DEV_AI_INTERNAL_TOKEN),
    AI_REQUEST_TIMEOUT_MS: durationMs.default(60_000),
  })
  .refine((config) => config.INSTANCE_TTL_MS >= 2 * config.INSTANCE_HEARTBEAT_MS, {
    path: ['INSTANCE_TTL_MS'],
    message: 'must be at least twice INSTANCE_HEARTBEAT_MS, so one late heartbeat is not a death',
  })
  .refine((config) => config.APP_ENV !== 'production' || config.HTTP_RATE_LIMIT === 'on', {
    path: ['HTTP_RATE_LIMIT'],
    message: 'must be "on" in production',
  })
  .refine(
    (config) =>
      config.APP_ENV !== 'production' || config.AI_INTERNAL_TOKEN !== DEV_AI_INTERNAL_TOKEN,
    { path: ['AI_INTERNAL_TOKEN'], message: 'must be set to a secret in production' },
  )
  .refine((config) => config.APP_ENV !== 'production' || config.FOCUS_GRACE_MS === 60_000, {
    path: ['FOCUS_GRACE_MS'],
    message: 'must be 60000 in production (the approved reconnect grace, D14/15/35)',
  });

export type AppConfig = z.infer<typeof configSchema>;

type IssueLike = {
  readonly path: readonly PropertyKey[];
  readonly message: string;
};

const describeIssues = (issues: readonly IssueLike[]): string => {
  const lines = issues.map((issue) => {
    const path = issue.path.map(String).join('.');
    return `  - ${path === '' ? '(root)' : path}: ${issue.message}`;
  });

  return lines.join('\n');
};

/**
 * Environment is validated once, at startup, so the rest of the process can treat
 * configuration as plain typed data. The env object is a parameter so tests never
 * have to mutate the real process environment.
 */
export const loadConfig = (env: NodeJS.ProcessEnv = process.env): AppConfig => {
  const result = configSchema.safeParse(env);
  if (result.success) {
    return result.data;
  }
  // Only variable names and validation messages are reported, never the values.
  throw new Error(`Invalid environment configuration:\n${describeIssues(result.error.issues)}`);
};
