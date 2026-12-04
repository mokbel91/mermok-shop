# Mermok — instructions for coding agents

Premium web shop for hand-hammered copper homeware, sold in Germany (EUR, 19% VAT incl.),
in German (default), English and Arabic (RTL). Phase 1 = order **request** checkout, no payment.

Source documents (read before larger changes):
- `documentation/Mermok — Business Analysis & BRD.md` — requirements (FR-xx / NFR-xx ids)
- `documentation/Mermok — Technical Architecture & Implementation Plan.md` — stack & rules
- `documentation/Mermok_Design_Package/Mermok/02_Screens/html/*.html` — artboards (source of truth for layout & copy)
- `design/tokens.css`, `design/logo/` — design tokens and logo SVGs

## Layout
```
apps/api     NestJS 11 + Prisma (PostgreSQL). Only owner of data and business rules.
apps/web     Next.js storefront (App Router, next-intl, Tailwind v4). Calls the API only.
apps/admin   Next.js + Refine + Ant Design dashboard. Calls the API only.
packages/shared  zod schemas, types, locales, price/VAT/format helpers (CommonJS build)
packages/config  tsconfig bases, Tailwind theme (tokens)
```

## Commands
- `pnpm install` · `pnpm infra:up` (postgres, mailpit via Docker)
- `pnpm db:migrate` · `pnpm db:seed`
- `pnpm dev` (web :3000, admin :3001, api :4000, Swagger at :4000/docs, mails at :8025)
- `pnpm build` · `pnpm typecheck` · `pnpm test` · `pnpm i18n:check`

## Rules
- TypeScript strict everywhere. No `.js` source files (scripts/ excepted).
- web/admin never import Prisma; they use the API (`/api` REST, typed with `@mermok/shared`).
- Money is integer cents. VAT, shipping and totals are computed **only** in the API.
- Translatable content lives in `…Translation` tables keyed by `locale`; fall back to `de` per field.
- UI strings: `apps/web/messages/{de,en,ar}.json`, `apps/admin/public/locales/*/common.json`,
  `apps/api/src/i18n/*/*.json`. Every key must exist in all three locales (`pnpm i18n:check`).
- Styling: token-mapped Tailwind classes / component classes in `apps/web/src/app/globals.css`.
  No raw hex values in components. Logical properties only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`).
- Never mirror logos, product photos or the play icon in RTL; mirror arrows/chevrons with `.flip`.
- German copy uses formal *Sie*. No exclamation marks, no urgency tricks, no emoji.
- Phase 1 checkout button is "Bestellanfrage senden" (never "Zahlungspflichtig bestellen").
- Conventional Commits; reference FR ids in commit bodies.
