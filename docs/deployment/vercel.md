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

   A random secret, in PowerShell:

   ```powershell
   $b = New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($b); [Convert]::ToBase64String($b)
   ```

4. In the service settings: pre-deploy command `node_modules/.bin/tsx src/db/migrate.ts`,
   health check path `/api/v1/readyz`, one replica, and generate a public domain.
5. Deploy, then open `https://<api-domain>/api/v1/readyz`. It should say `ready`.

If the logs say Redis cannot be found, add `?family=0` to the end of `REDIS_URL`.

## 2. Vercel (web)

1. In `vercel.json`, replace `REPLACE-WITH-YOUR-API-ADDRESS` with the Railway domain
   (no `https://`, the file already has it). Commit and push.
2. **Add New Project**, import the repository. Keep the root directory at the repository root.
3. Set these environment variables before the first build:

   | Variable | Value |
   | --- | --- |
   | `VITE_SOCKET_URL` | `https://<api-domain>` |
   | `ENABLE_EXPERIMENTAL_COREPACK` | `1` (so the pinned pnpm version is used) |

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
- **Visitor addresses:** `TRUST_PROXY_HOPS=2` has not been verified on these two hosts. If
  many people get "too many attempts" together, the count is wrong. Someone calling the API
  address directly can also disguise their address from the rate limiter.
- **AI:** the AI service is not deployed, so "Help me start" and the weekly reflection report
  that they are unavailable. To add it, deploy `services/ai` as a second private Railway
  service with the same `AI_INTERNAL_TOKEN`, and set `AI_SERVICE_URL` on the API.
- **Not yet done:** backups (switch them on in Railway, and test a restore), error
  monitoring, password reset and account deletion.
- **Plans and prices** change: check both providers. Vercel's free plan is for
  non-commercial use.
