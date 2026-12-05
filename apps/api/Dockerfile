# Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS base
RUN apk add --no-cache openssl
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages ./packages
COPY apps/api ./apps/api
COPY apps/web/messages ./apps/web/messages
RUN pnpm install --frozen-lockfile --filter @mermok/api...
RUN pnpm --filter @mermok/shared build && pnpm --filter @mermok/api build
# Not --prod: the prisma CLI (generate, migrate deploy) and ts-node (seed) are devDependencies
RUN pnpm deploy --filter @mermok/api /out && cp -r apps/api/dist apps/api/prisma /out/ \
  && cp -r apps/web/messages /out/messages \
  && cd /out && npx prisma generate

FROM node:22-alpine AS run
RUN apk add --no-cache openssl
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build /out ./
RUN mkdir -p uploads && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:4000/health || exit 1
# Apply migrations before start (architecture plan: prisma migrate deploy before start)
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
