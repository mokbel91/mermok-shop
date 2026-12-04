# Build from the repo root: docker build -f apps/api/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS build
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages ./packages
COPY apps/api ./apps/api
RUN pnpm install --frozen-lockfile --filter @mermok/api...
RUN pnpm --filter @mermok/shared build && pnpm --filter @mermok/api build
RUN pnpm deploy --filter @mermok/api --prod /out && cp -r apps/api/dist apps/api/prisma /out/ \
  && cd /out && npx prisma generate

FROM node:22-alpine AS run
ENV NODE_ENV=production
WORKDIR /app/apps/api
COPY --from=build /out ./
RUN mkdir -p uploads && chown -R node:node /app
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:4000/health || exit 1
# Apply migrations before start (architecture plan: prisma migrate deploy before start)
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/main.js"]
