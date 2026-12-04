# Mermok — Technical Architecture & Implementation Plan

Nov 21, 2026 · @Ahmed Toba

## Recommendation at a glance

Build Mermok as a **TypeScript monorepo with three apps**: a **Next.js (React, TypeScript) storefront**, a **NestJS (TypeScript, Node.js) REST API**, and a **Next.js + Refine admin dashboard**, sharing types through one `packages/shared` library. PostgreSQL (via Prisma) stores everything, photos live on Cloudflare R2 and email goes through Brevo. All apps ship as Docker containers, run at **€0/month** at launch and move to any server by copying one `docker-compose.yml`.

&#91;embedded content: target architecture · 3 TypeScript apps in Docker, free managed edges\]

The browser never talks to the database: the storefront and the dashboard both call the NestJS API, which owns business rules, translations, emails and (in Phase 2) payments.

| Layer | Choice | Why |
| --- | --- | --- |
| Storefront (`apps/web`) | Next.js (App Router) + React + TypeScript + Tailwind CSS + next-intl | Server-rendered/static pages for SEO, locale routing, RTL |
| Admin dashboard (`apps/admin`) | Next.js + Refine (React, TypeScript, MIT) + Ant Design | CRUD screens generated from the API, built-in i18n provider, Ant Design supports RTL |
| Backend API (`apps/api`) | NestJS 11 (TypeScript, Node.js) with OpenAPI/Swagger, class-validator, nestjs-i18n | Modules, dependency injection, guards for roles, typed DTOs |
| Database | PostgreSQL + Prisma ORM | Type-safe queries and migrations, portable |
| Auth | NestJS + Passport (JWT in httpOnly cookies), argon2 password hashes | Customers and staff in one system, role guards |
| Background jobs | pg-boss (queue inside PostgreSQL) | Emails, image processing, feeds without running Redis |
| Shared code (`packages/shared`) | zod schemas + TypeScript types; API client generated from OpenAPI | One definition of a Product or Order across all apps |
| Media | Cloudflare R2 via S3 API; sharp for resizing | 10 GB free, no egress fees |
| Email | Brevo SMTP + React Email templates | 300/day free, EU company |
| Monorepo & CI | pnpm workspaces + Turborepo; GitHub Actions | One install, cached builds, one pipeline |
| Payments (Phase 2) | PayPal + Stripe (cards, Apple Pay, Google Pay, Klarna) as a NestJS module | The German checkout mix |

## Options compared

NestJS + Refine gives a clean, all-TypeScript split between frontend and backend that any Node.js developer can own; the price is about 3 extra weeks to build the admin screens and auth that a CMS would have provided.

**Backend framework (all TypeScript on Node.js)**

| Option | Strengths | Weaknesses | Verdict |
| --- | --- | --- | --- |
| **NestJS 11** (chosen) | Structured modules, dependency injection, guards, OpenAPI generation, large ecosystem, easy for agents to follow | More boilerplate than micro-frameworks | Best for a long-lived shop API |
| Payload CMS as separate backend | Dashboard, auth and field translations included | CMS conventions instead of a classic API; less control over business logic | Fastest, but not the requested split |
| Fastify / Hono (plain) | Very fast, minimal | You assemble structure, validation, docs yourself | Too bare for a team project |
| AdonisJS 6 | Batteries included (ORM, auth, mail) | Smaller ecosystem, fewer examples | Viable alternative |

**Admin dashboard (React + TypeScript)**

| Option | Strengths | Weaknesses | Verdict |
| --- | --- | --- | --- |
| **Refine + Ant Design** (chosen) | MIT, headless core, CRUD from the API, i18n provider, works in Next.js, Ant Design has RTL | You write each resource screen (fast with its generators) | Best balance |
| React-Admin | Mature, Material UI | Some features in paid edition | Good alternative |
| AdminJS (inside NestJS) | Auto-generated from models | Hard to customise, weak RTL | Too rigid |
| Fully custom React admin | Total control | Slowest | Not needed |

Not recommended for hosting: **Vercel Hobby** is restricted to non-commercial personal use ([Vercel fair use](https://vercel.com/docs/limits/fair-use-guidelines)), and sleep-on-idle free tiers (e.g. Render free) add a 30–60 s delay to the first order request after a quiet period. Sources: [Refine i18n](https://refine.dev/docs/guides-concepts/i18n), [nestjs-i18n](https://npmjs.com/nestjs-i18n).

## Backend & admin dashboard

The NestJS API owns all data and rules; the Refine dashboard at `admin.mermok.de` is a client of the same API, protected by staff roles.

### API modules (NestJS)

| Module | Responsibility | Main endpoints |
| --- | --- | --- |
| Auth | Staff and customer login, JWT in httpOnly cookies, password reset, roles guard | `POST /auth/login`, `/auth/refresh`, `/auth/reset` |
| Catalog | Products, variants, categories, translations, publish workflow, stock | `GET /products?locale=de`, `GET /products/:slug`, admin CRUD under `/admin/products` |
| Media | Upload to R2, resize with sharp (AVIF/WebP), alt text per locale | `POST /admin/media` |
| Cart & checkout | Server-side cart, price/VAT/shipping calculation, order-request creation | `POST /cart/items`, `POST /checkout/request` |
| Orders | Status workflow, order numbers, internal notes, tracking, CSV export | `PATCH /admin/orders/:id/status` |
| Customers | Accounts, addresses, GDPR export and delete | `GET /me`, `DELETE /me` |
| Content | Pages, navigation, site settings, legal texts, FAQ (all localized) | `GET /pages/:slug`, `GET /settings` |
| Inquiries & withdrawals | Contact form, custom requests, §356a withdrawal with timestamped receipt | `POST /inquiries`, `POST /withdrawals` |
| Notifications | Email templates per locale, sent via pg-boss jobs | internal |
| SEO | Sitemap data, Merchant Center feed, redirects, revalidation webhook to the storefront | `GET /seo/sitemap`, `GET /feeds/google.xml` |
| Payments (Phase 2) | PayPal and Stripe adapters, webhooks, refunds | `POST /payments/intent`, `/webhooks/*` |

### Data model (Prisma)

Translatable entities use a base table plus a `…Translation` table keyed by `locale` (`de`, `en`, `ar`), so adding a fourth language is data, not a migration.

| Model | Key fields | Translation table |
| --- | --- | --- |
| Product | id, sku, priceCents, compareAtCents, stock, status (draft/published), categoryId, featured, foodSafe, weightG, heightCm, widthCm, material, manufacturing | ProductTranslation: locale, name, subtitle, slug, description, care, safetyInfo, seoTitle, seoDescription |
| Variant | id, productId, sku, option, priceDeltaCents, stock | VariantTranslation: locale, label |
| Category | id, imageId, sort | CategoryTranslation: locale, name, slug, seo fields |
| Media | id, key in R2, width, height, focal point, sizes | MediaTranslation: locale, alt |
| Page | id, key, blocks (JSON) | PageTranslation: locale, title, slug, blocks content, seo fields |
| OrderRequest | id, number (MRK-2026-00042), customerId?, email, addresses (JSON snapshot), items (snapshot), subtotal, shipping, vatIncluded, total, deliveryMethod, note, status, trackingNo, locale, timestamps | — (stores customer locale) |
| OrderEvent | orderId, fromStatus, toStatus, userId, note, createdAt | — (audit trail) |
| Customer, Address | email, passwordHash, name, locale, marketingConsent | — |
| StaffUser | email, passwordHash, role (ADMIN, EDITOR, ORDER\_DESK) | — |
| Inquiry, Withdrawal, Redirect, Setting | as in the BRD | Setting labels localized |

### Roles

| Role | Can do |
| --- | --- |
| Admin | Everything, including users, settings and legal texts |
| Editor | Products, categories, pages, media, translations; no orders or settings |
| Order desk | Order requests, inquiries, withdrawals, customers (read); change status and tracking |

### Order-request workflow

&#91;embedded content: order request states · Phase 1\]

Each status change goes through the Orders service, writes an OrderEvent and queues the matching email in the customer's language. Phase 2 lets online payment move an order from New straight to Paid.

### Admin dashboard (Refine) screens

- Start page: today's new requests, awaiting payment > 3 days, low stock (≤ 3), untranslated items.
- Products: list with filters; edit form with DE / EN / AR tabs side by side, variants, images (drag to sort), SEO preview, publish check that blocks missing translations.
- Categories, Pages (block editor), Navigation, Settings (shipping, VAT, contact, legal entity), Legal texts.
- Orders: list by status, detail with timeline (OrderEvents), status buttons, tracking field, packing slip print, CSV export.
- Customers, Inquiries, Withdrawals, Redirects, Staff users and roles.
- Admin UI language DE / EN / AR via Refine's i18nProvider (react-i18next); Ant Design `ConfigProvider direction="rtl"` for Arabic.

## Localization (backend and frontend)

Localization runs on five layers, the same three locales everywhere (`de` default, `en`, `ar` RTL): content in translation tables, API messages in nestjs-i18n, storefront text in next-intl, admin text in Refine's i18n provider, and localized URLs.

| Layer | Tool | How it works |
| --- | --- | --- |
| Content (products, pages, SEO, alt text, legal texts) | Prisma translation tables | Every public endpoint takes `?locale=` (or `Accept-Language`) and returns that locale, falling back to `de` per field; response includes `availableLocales` and each locale's slug for the language switcher |
| API messages (validation errors, email subjects, PDF texts) | nestjs-i18n with JSON files per locale | Resolves language from query, header or customer profile; type-safe keys ([nestjs-i18n](https://npmjs.com/nestjs-i18n)) |
| Storefront interface text | next-intl + `messages/de.json`, `en.json`, `ar.json` | ICU plurals ("1 Artikel / 3 Artikel"); missing keys fail the type-check |
| Storefront URLs | next-intl localized pathnames + per-locale slugs from the API | `/de/produkte/kupfer-kandelaber`, `/en/products/copper-candelabra`, `/ar/...` ([next-intl routing](https://next-intl.dev/docs/routing/configuration)) |
| Admin dashboard | Refine `i18nProvider` + react-i18next; Ant Design RTL | Each staff member picks DE, EN or AR; content forms show all three locales in tabs ([Refine i18n](https://refine.dev/docs/guides-concepts/i18n)) |

Shared locale list, currency and formatting helpers live in `packages/shared`, so all three apps format `79,00 €` the same way.

**Rules for the frontend**

- `<html lang dir>` set per locale; all layout in CSS logical properties and Tailwind's `rtl:` variant, as the design system specifies.
- Numbers, prices and dates through `Intl.NumberFormat` / `DateTimeFormat` with the locale: `79,00 €` (DE), `€79.00` (EN), `79,00 €` with Western digits (AR).
- First visit: suggest a language from `Accept-Language` with a banner, never a forced redirect (search bots must see every locale).
- Transactional emails rendered with React Email in the order's stored locale.

**Translation workflow**

1. Editor writes German first (primary market) in the dashboard.
2. Optional "Translate draft" button: the API calls DeepL (free tier) to pre-fill EN and AR as unpublished drafts.
3. A native speaker reviews AR and EN; the API refuses to publish a product with missing required translations.
4. Interface strings (`messages/*.json`, API and admin locale files) are edited in the repo; a CI check fails when a key exists in one locale but not the others.

## SEO plan

The shop is server-rendered and largely static, so SEO is mostly built in; the work is correct multilingual signals, product structured data and German-language content.

| Area | What we build | Done when |
| --- | --- | --- |
| Rendering | Static generation + on-demand revalidation when an editor publishes (the API calls a signed revalidate webhook on the storefront) | Every public page is HTML on first byte |
| Multilingual signals | `hreflang` for de, en, ar + `x-default` (→ de) in `<head>` and in the sitemap; self-canonical per locale | Google Search Console shows no hreflang errors |
| Sitemaps | `sitemap.xml` index with per-locale sitemaps generated from the API (products, categories, pages) | Submitted to Google and Bing |
| Metadata | Title, description, OG image per page and locale from the SEO fields of each translation, with sensible fallbacks | No page without a unique title |
| Structured data | JSON-LD: Product + Offer (EUR, availability, shipping details, return policy), BreadcrumbList, Organization, WebSite with SearchAction, FAQPage | Rich Results Test passes |
| Free product listings | Google Merchant Center feed generated by the API (one per locale) | Products appear in Google Shopping free listings |
| Indexing rules | `noindex` on cart, checkout, account, search, wishlist; 301 redirects managed in the dashboard | No thin pages indexed |
| Performance | `next/image` with AVIF/WebP, fonts self-hosted and subset, Cloudflare caching of HTML and images | Lighthouse mobile ≥ 90, LCP < 2.5 s |
| Content | German keyword research (e.g. “Kupfer Kerzenleuchter”, “Kerzenständer Kupfer handgemacht”), care-guide and gift-guide articles, process page as link magnet | 6 articles in the first 3 months |
| Measurement | Search Console, Bing Webmaster Tools, Plausible or GA4 after consent | Monthly SEO report |

## Free hosting setup and upgrade path

Launch on Option A at €0; the same Docker Compose file moves unchanged to a paid EU server the day the shop outgrows the free VM.

### Hosting options

| Option | Monthly cost | Pros | Cons |
| --- | --- | --- | --- |
| **A. Free VM + Docker Compose** (recommended) | €0 | Oracle Always Free Arm VM: 2 OCPU / 12 GB RAM, Frankfurt region — enough for web, admin, API and Postgres (\~2–3 GB RAM in use); commercial use allowed; full control | You run updates and backups; Oracle halved the allowance in June 2026 ([InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)); idle Always Free instances can be reclaimed if CPU stays under 20% for 7 days ([Oracle docs](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)) — upgrade the account to pay-as-you-go (still €0 within free limits) to avoid this |
| B. Small EU VPS (Hetzner, Netcup) | approx. €4–6 | Same Compose file as A, no reclaim risk, simplest paid step | Not free |
| C. Split: storefront on Cloudflare (OpenNext), API + admin on the VM | €0–$5 | Storefront served from the edge | Two deployment targets; Workers free plan allows only 10 ms CPU per request ([limits](https://developers.cloudflare.com/workers/platform/limits)) — consider only after launch |
| Not recommended: Vercel Hobby | €0 | Easiest Next.js hosting | Non-commercial use only |

### Free building blocks (limits checked 21 Nov 2026)

| Service | Free allowance | Used for |
| --- | --- | --- |
| Cloudflare (DNS, CDN, SSL) | Free plan | Domain, caching, HTTPS, bot protection |
| Cloudflare R2 | 10 GB storage, 1M writes and 10M reads per month, no egress fees ([R2 pricing](https://developers.cloudflare.com/r2/pricing)) | Product photos, nightly DB backups |
| Neon Postgres (optional, instead of DB in VM) | 1 GB storage and 100 CU-hours per project per month; scales to zero after 5 min ([Neon](https://neon.com/faqs/free-plan-limits-and-quotas)) | Managed DB, branches for staging |
| Brevo | 300 emails per day ([Brevo](https://help.brevo.com/hc/en-us/articles/208580669)); free emails carry a Brevo footer | Order emails, newsletter double opt-in |
| GitHub + Actions | Free for private repos within monthly minutes | Code, CI, image registry |

### Environments

| Environment | Where | Notes |
| --- | --- | --- |
| Local | `docker compose up` → `web` :3000, `admin` :3001, `api` :4000, `postgres`, `minio` (S3 stand-in), `mailpit` (catches emails) | Prisma seed loads the sample products from the designs |
| Staging | Second Compose project on the same VM: `staging.mermok.de`, `admin.staging…`, `api.staging…`; password-protected, `noindex` | Auto-deploy from `main` |
| Production | `mermok.de`, `admin.mermok.de`, `api.mermok.de` behind Caddy (automatic HTTPS) and Cloudflare | Deploy on tagged release; `prisma migrate deploy` before start; nightly `pg_dump` to R2 kept 30 days |

**Move off free hosting when:** more than \~50 orders per day, the VM's CPU stays above 60%, R2 passes 8 GB, or Brevo's 300/day becomes a limit (Starter plan removes it).

## Implementation plan

Phase 1 takes about 12 weeks from kick-off with one full-stack TypeScript developer using AI agents, and goes live as a soft launch in week 13; the separate NestJS API and Refine dashboard add about 3 weeks compared with a CMS. Phase 2 payments take about 4 more weeks, roughly 3 months after launch.

&#91;embedded content: delivery timeline · weeks from kick-off\]

| Weeks | Milestone | Deliverables | BRD refs |
| --- | --- | --- | --- |
| 1 | Setup & decisions | Monorepo (pnpm + Turborepo), three app skeletons, Docker Compose, CI, staging on the free VM, Cloudflare, shared package | — |
| 2–3 | Foundations | Prisma schema + migrations + seed, NestJS auth and roles, OpenAPI + generated client, design tokens in Tailwind, UI components (Storybook), storefront header/footer, locale routing + RTL | FR-01–05, NFR-03–04 |
| 4–5 | Admin dashboard | Refine app: products with DE/EN/AR tabs, media upload to R2, categories, pages, settings, staff users | FR-44–46 |
| 6–7 | Catalog | Catalog API, Home, Shop with filters, Product detail, search overlay + results, wishlist, mega-menu | FR-06–23, FR-36–37 |
| 8–9 | Checkout & orders | Cart + checkout API, mini-cart, cart, 3-step checkout, order-request workflow, emails via pg-boss, confirmation, account, orders screens in admin | FR-24–35, FR-45 |
| 10 | Content & legal | Manufacturing, About, Contact, FAQ, legal pages, withdrawal flow, cookie consent, newsletter | FR-38–43, legal |
| 11 | Quality | SEO (sitemaps, hreflang, JSON-LD, Merchant feed, revalidation), performance, accessibility audit, all translations, API tests | NFR-01–09 |
| 12 | Acceptance | User acceptance test, lawyer review, real photos and products entered, backup/restore drill | — |
| 13 | Go-live | Soft launch, Search Console, monitoring | — |
| \~25–28 | Phase 2 | Payments module (PayPal, Stripe: cards, Apple Pay, Google Pay, Klarna), “Zahlungspflichtig bestellen”, invoices (PDF), automatic Paid status | FR-31 |

Each week ends with a staging demo; every page is accepted against its artboard and the definition of done below.

## Repo structure and rules for implementation agents

One monorepo, three apps, one shared package: agents work in a predictable tree, share types end to end, and every pull request meets the same definition of done.

```
mermok/
  apps/
    web/                          # Next.js storefront (React, TypeScript)
      src/app/[locale]/           # one route per artboard: page.tsx
      src/components/ui/          # design-system components (Button, ProductCard, ...)
      src/components/sections/    # Hero, ProcessStrip, VideoBanner, ...
      src/i18n/  messages/de.json en.json ar.json
      src/app/sitemap.ts robots.ts  api/revalidate/route.ts
    admin/                        # Next.js + Refine dashboard
      src/resources/              # products, categories, pages, orders, ...
      src/providers/              # dataProvider (API client), authProvider, i18nProvider
      public/locales/de|en|ar/
    api/                          # NestJS (TypeScript)
      src/modules/                # auth, catalog, media, cart, orders, customers,
                                  # content, inquiries, withdrawals, notifications, seo
      src/common/                 # guards, interceptors, filters, pipes
      src/i18n/de|en|ar/          # nestjs-i18n message files
      src/emails/                 # React Email templates per status
      prisma/schema.prisma  migrations/  seed.ts
  packages/
    shared/                       # zod schemas, types, locales, price/VAT/format helpers
    api-client/                   # generated from the API's OpenAPI spec
    config/                       # eslint, tsconfig, tailwind preset (design tokens)
  design/                         # tokens.css, screen HTML/PNG references, logo files
  docker-compose.yml  docker-compose.prod.yml  Caddyfile  .env.example
  turbo.json  pnpm-workspace.yaml
  .github/workflows/ci.yml        # lint, type-check, test, build 3 images, deploy
  CLAUDE.md                       # standing instructions for coding agents
```

**Conventions**

- TypeScript strict in every app; no `.js` source files; ESLint + Prettier from `packages/config`; Conventional Commits; one feature per pull request referencing its FR-id.
- The API is the only owner of data: web and admin never import Prisma; they call the generated client in `packages/api-client`.
- DTOs validated with class-validator in NestJS and mirrored as zod schemas in `packages/shared`; OpenAPI spec regenerated in CI and the client rebuilt from it.
- Tailwind preset maps 1:1 to design-system tokens (`cream-50`, `copper-700`, `radius-md` …); no raw hex values in components; only logical CSS properties (`ms-`, `me-`, `ps-`, `pe-`) so Arabic works without extra code.
- Storefront: Server Components by default; client components only for cart, filters, gallery, forms.
- Money stored as integer cents; VAT and shipping computed only in the API.
- Secrets only in environment variables; `.env.example` lists every key per app.

**Definition of done (every page or feature)**

- [ ] Matches its artboard in the design file at 1440 and 390 px
- [ ] Checked in DE, EN and AR (RTL), no missing message keys in web, admin or API
- [ ] axe: zero serious or critical accessibility issues; keyboard usable
- [ ] Lighthouse mobile ≥ 90 for performance, SEO and accessibility
- [ ] Metadata, canonical and hreflang present; JSON-LD valid where applicable
- [ ] API: unit tests for services (prices, VAT, status changes), e2e tests (Supertest) for each endpoint, OpenAPI updated
- [ ] Playwright test for checkout, admin order handling and withdrawal
- [ ] Deployed to staging and reviewed by the product owner

## Costs, risks and decisions

Phase 1 runs at about €15 per year (the domain); the real costs are people's time and, in Phase 2, payment fees per sale.

| Item | Phase 1 | Later |
| --- | --- | --- |
| Hosting, database, media, CDN | €0 | approx. €5–15/month on a paid VPS or Workers Paid |
| Email | €0 (Brevo free) | Brevo Starter when volume grows |
| Domain `mermok.de` | approx. €10–15/year | same |
| Legal texts | one-off or subscription from a legal-text service | updates included |
| Payments | none | per-transaction fees of PayPal / Stripe |

| Risk | Mitigation |
| --- | --- |
| Free tiers change without notice (Oracle halved its free VM in 2026) | Docker everywhere; documented 1-hour move to a paid VPS; nightly backups off-box in R2 |
| Single VM is a single point of failure | Cloudflare serves cached pages if the VM is down; uptime monitor alerts; restore drill once per quarter |
| Arabic quality from machine translation | Native-speaker review before publish; publish check blocks missing locales |
| Phase 1 manual workflow too slow for customers | Reply-within-24 h promise in the UI; move Phase 2 forward if request→paid falls below 50% |
| More code to own than with a CMS (auth, admin screens, translations UI) | Follow NestJS and Refine generators and conventions; shared types and OpenAPI client; e2e tests on every pull request; pin versions |

**Decisions needed from you**

- [ ] Hosting: Option A (free VM, recommended) or Option B (small EU VPS, approx. €5/month)
- [ ] Stack: decided — Next.js (React, TypeScript) storefront and admin, NestJS (TypeScript) API, in one monorepo
- [ ] Who reviews Arabic and German translations
- [ ] Domain and the legal entity named in the Impressum
- [ ] Kick-off date (the timeline above counts weeks from kick-off)
