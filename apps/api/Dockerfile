# The Focus Flow API with its background workers (ROLE=all). Build from the repository root:
#   docker build -f apps/api/Dockerfile -t focusflow-api .
# Migrate as a separate step before each release (never at startup, I6):
#   node_modules/.bin/tsx src/db/migrate.ts
FROM node:24-slim
RUN npm install --global pnpm@12.5.1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/api/package.json apps/api/
COPY packages/contracts/package.json packages/contracts/
RUN pnpm install --frozen-lockfile --filter "@focus-flow/api..."
COPY packages/contracts packages/contracts
COPY apps/api apps/api
RUN pnpm --filter @focus-flow/api build

ENV NODE_ENV=production HOST=0.0.0.0
WORKDIR /app/apps/api
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
