# Build from the repo root: docker build -f apps/web/Dockerfile .
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@9.15.9 --activate
WORKDIR /app

FROM base AS build
ARG NEXT_PUBLIC_SITE_URL=https://mermok.de
ARG MEDIA_PUBLIC_URL=https://media.mermok.de
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL MEDIA_PUBLIC_URL=$MEDIA_PUBLIC_URL NEXT_TELEMETRY_DISABLED=1 NEXT_STANDALONE=true API_INTERNAL_URL=http://api:4000
COPY pnpm-lock.yaml pnpm-workspace.yaml package.json turbo.json ./
COPY packages ./packages
COPY apps/web ./apps/web
RUN pnpm install --frozen-lockfile --filter @mermok/web...
RUN pnpm --filter @mermok/shared build && (pnpm --filter @mermok/web build || pnpm --filter @mermok/web build || pnpm --filter @mermok/web build)
FROM node:22-alpine AS run
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/web/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=node:node /app/apps/web/public ./apps/web/public
COPY --from=build --chown=node:node /app/apps/web/messages ./apps/web/messages
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
