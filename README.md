# Mermok

Web shop for hand-hammered copper homeware — Germany, EUR (19 % VAT incl.), German / English / Arabic (RTL).
Phase 1 ends in an **order request** ("Bestellanfrage senden"); Mermok confirms availability and payment by email.

| App | Stack | Local URL |
| --- | --- | --- |
| `apps/web` | Next.js 15 storefront, next-intl, Tailwind v4 | http://localhost:3000 |
| `apps/admin` | Next.js 14 + Refine 4 + Ant Design | http://localhost:3001 |
| `apps/api` | NestJS 11 + Prisma + PostgreSQL | http://localhost:4000 (Swagger: `/docs`) |
| `packages/shared` | zod schemas, DTO types, locales, price/VAT helpers | — |
| `e2e` | Playwright + axe | — |

## Getting started

```bash
pnpm install
cp .env.example .env && cp .env apps/api/.env && cp .env apps/web/.env.local && cp .env apps/admin/.env.local
pnpm infra:up                   # postgres (host port 5433), mailpit (emails at http://localhost:8025)
pnpm db:migrate && pnpm db:seed # schema + the sample catalog from the designs
pnpm dev                        # api :4000, web :3000, admin :3001
```

Seeded staff logins (password `Mermok!2026`, change via `SEED_ADMIN_PASSWORD`):
`admin@mermok.de` (Admin), `editor@mermok.de` (Editor), `orders@mermok.de` (Order desk).

Media is stored on local disk in development (`STORAGE_DRIVER=local`, served by the API at `/media`);
set `STORAGE_DRIVER=s3` with the `S3_*` variables for Cloudflare R2 in production.

## Quality checks

```bash
pnpm i18n:check                       # every UI key exists in de, en and ar
pnpm typecheck && pnpm test           # types + unit tests (pricing, shared helpers)
pnpm --filter @mermok/api test:e2e    # API end-to-end (needs a seeded database)
pnpm build && pnpm start              # production build of all apps
pnpm --filter @mermok/e2e e2e:install # once: download Chromium
pnpm e2e                              # browser tests: checkout, admin order handling, withdrawal, axe (WCAG 2.2 AA)
```

CI (`.github/workflows/ci.yml`) runs all of the above, checks the OpenAPI spec is current and builds the
three Docker images to GHCR on `main` and on `v*` tags.

## Deployment

One VM (Oracle Always Free Arm or any small EU VPS) runs `docker-compose.prod.yml`:
PostgreSQL, API, storefront, admin, Caddy (automatic HTTPS for `mermok.de`, `admin.` and `api.`) and a
nightly `pg_dump` to R2 kept for 30 days (`scripts/backup.sh`). Migrations run on API start.

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production up -d
```

Staging: same file as a second Compose project with `NEXT_PUBLIC_NOINDEX=true`.

## Delivery phases

| # | Phase | Scope |
| --- | --- | --- |
| 0 | Monorepo setup | pnpm + Turborepo, shared & config packages, Docker infra |
| 1 | API foundations | Prisma schema, seed, auth & roles, i18n, OpenAPI, email queue |
| 2 | API modules | catalog, media, cart/checkout, orders, customers, content, inquiries, withdrawals, SEO |
| 3 | Storefront foundations | locale routing + RTL, tokens, header/footer, overlays, UI kit |
| 4 | Storefront catalog | home, shop, product, search, wishlist |
| 5 | Cart, checkout & account | cart, 3-step order-request checkout, confirmation, account |
| 6 | Content & legal | manufacturing, about, contact, FAQ, withdrawal, legal pages, 404 |
| 7 | Admin dashboard | Refine resources for products, orders, content, settings, staff |
| 8 | Quality & delivery | sitemap/robots, accessibility fixes, Playwright + axe, Docker, CI |

## Before go-live (open items)

- Legal texts in the CMS are placeholders marked for lawyer review (Impressum, Datenschutz, AGB, Widerrufsbelehrung);
  fill company data, bank details (Admin → Settings) and the GPSR EU responsible person.
- Replace stand-in photography and add the workshop film URL per product.
- Configure Brevo SMTP, R2, `DEEPL_API_KEY` (optional), strong `JWT_*` / `REVALIDATE_SECRET` values.
- Run Lighthouse on the deployed staging site (target ≥ 90 mobile).

See `CLAUDE.md` for coding rules and `documentation/` for the BRD, architecture plan and designs.
