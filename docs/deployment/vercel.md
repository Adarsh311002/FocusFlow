# Deploying: web on Vercel, API on Railway

For a first, small release. The web app is static files on Vercel. The API (with its
background workers), PostgreSQL and Redis run on Railway.

```text
Browser ── pages and /api/* ──> Vercel ── /api/* ──> API on Railway
Browser ── /socket.io (live rooms, presence) ──────> API on Railway
```

Why the API is not on Vercel: containers there scale to zero after five minutes idle,
WebSockets close at the function's time limit, and always-on workers (Daemons) are in beta
and realistically need the Pro plan. Vercel also does not document passing WebSockets through
a rewrite, so the browser opens the live connection straight to the API.

You create the accounts, connect GitHub and enter the secrets yourself.

## Before you start

The code must be on the branch both services deploy from (`main`): commit, push and merge
first.

## 1. Railway (API, PostgreSQL, Redis)

1. New project, then **Deploy from GitHub repo**, and pick this repository.
2. Add a **PostgreSQL** database and a **Redis** database to the same project.
3. On the API service set these variables:

   | Variable | Value |
   | --- | --- |
   | `RAILWAY_DOCKERFILE_PATH` | `apps/api/Dockerfile` |
   | `APP_ENV` | `production` |
   | `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` |
   | `REDIS_URL` | `${{Redis.REDIS_URL}}` |
   | `JWT_ACCESS_SECRETS` | `k1:` followed by a new random secret |
   | `AI_INTERNAL_TOKEN` | another new random secret |
   | `TRUST_PROXY_HOPS` | `2` |
   | `TRUSTED_PROXY_SECRET` | another new random secret; the same value goes into Vercel's `FF_PROXY_SECRET` |

   A random secret, in PowerShell:

   ```powershell
   $b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```

4. In the service settings: Dockerfile path `apps/api/Dockerfile`, pre-deploy command
   `node_modules/.bin/tsx src/db/migrate.ts`, health check path `/api/v1/readyz`, one replica,
   and generate a public domain. Keep these in the service settings: Railway no longer lets new
   services opt in to a `railway.json` file.
5. Deploy, then open `https://<api-domain>/api/v1/readyz`. It should say `ready`.

If the logs say Redis cannot be found, add `?family=0` to the end of `REDIS_URL`.

## 2. Vercel (web)

1. In `vercel.json`, put the Railway domain in the `/api` rewrite **and** in the
   `Content-Security-Policy` header's `connect-src` (both `https://` and `wss://`), or the
   browser will refuse the live connection. Commit and push.
2. **Add New Project**, import the repository. Keep the root directory at the repository root.
3. Set these environment variables before the first build:

   | Variable | Value |
   | --- | --- |
   | `VITE_SOCKET_URL` | `https://<api-domain>` |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` (so the pinned pnpm version is used) |
   | `FF_PROXY_SECRET` | the API's `TRUSTED_PROXY_SECRET` (the `/api` rewrite sends it as `x-ff-proxy-secret`) |

4. Deploy and note the web address.

## 3. Join the two

Back on Railway add `WEB_ORIGINS` = `https://<your-web-address>` and redeploy.

## Check it

- Sign up, then reload the page: you stay signed in.
- The header shows **Live**.
- Run a one-minute session to the end.
- Open a room in two browsers: presence, chat and the timer update in both.

## Limits of this setup

- **Previews:** Vercel preview addresses are not in `WEB_ORIGINS`, so live features do not
  work on them, and they talk to the production API.
- **Visitor addresses** (checked on both hosts): requests through Vercel's rewrite are counted
  by the visitor address Vercel forwards, believed only with the shared secret; requests and live
  connections straight to Railway are counted by the address Railway forwards (2 hops). If the two
  secrets differ, every visitor through Vercel shares one count and many people may get "too many
  attempts" together.
- **AI:** the AI service is not deployed, so "Help me start" and the weekly reflection report
  that they are unavailable. To add it, deploy `services/ai` as a second private Railway
  service with the same `AI_INTERNAL_TOKEN`, and set `AI_SERVICE_URL` on the API.
- **Not yet done:** backups (switch them on in Railway, and test a restore), error
  monitoring, password reset and account deletion.
- **Plans and prices** change: check both providers. Vercel's free plan is for
  non-commercial use.
