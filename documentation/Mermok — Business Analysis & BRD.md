# Mermok — Business Analysis & BRD

Nov 20, 2026 · @Ahmed Toba

## Executive summary

Mermok will launch a premium, design-led web shop for handcrafted copper homeware (candelabras, candlesticks, napkin holders, vases, trays) sold to customers in Germany, priced in EUR incl. 19% VAT, in German, English and Arabic.

- **Phase 1 (MVP):** catalog, product pages, cart and an *order request* checkout. No online payment; Mermok confirms availability, shipping and payment details by email (bank transfer / PayPal invoice).
- **Phase 2:** switch on online payment (PayPal, credit/debit cards, Apple Pay, Klarna optional) without redesign; the checkout screens already contain the payment step.
- **Phase 3:** EU-wide shipping, OSS VAT, extra languages and B2B/custom orders.

The visual language follows the provided Mermok mockup: warm cream backgrounds, copper accents, serif headlines, soft rounded cards and photography-led layouts. A full design system and screen set (desktop + mobile, LTR + RTL) are delivered alongside this BRD for implementation agents.

**Primary goal:** 25 qualified order requests per month within 3 months of launch, with at least 60% converting to paid orders.

## Business analysis

Mermok competes on craft provenance and design, not price: the site must prove "hand-hammered by artisans" in every screen through process photography, video and material facts.

### Target personas

| Persona | Profile | Need | What the site must show |
| --- | --- | --- | --- |
| Design-conscious homeowner | 30–55, urban Germany, buys from design stores and Instagram | A statement piece for dining table or living room | Large imagery, dimensions, styling in real interiors |
| Gift buyer | Any age, buys for weddings, housewarmings, Christmas | Safe, beautiful gift with clear delivery date | Gift wrap option, price band filters, delivery estimate |
| Arabic-speaking customer in Germany | Middle-East diaspora, values copper craft heritage | Familiar crafts, shopping in Arabic | Full Arabic RTL experience, heritage story |
| Interior designer / hospitality (later B2B) | Hotels, restaurants, studios | Quantities, customisation, quotes | Custom request form, material specs, lead time |

### Competitive landscape

| Competitor type | Strength | Mermok's edge |
| --- | --- | --- |
| Marketplaces (Etsy, Amazon Handmade) | Traffic and trust | Own brand story, curated premium look, no marketplace fees |
| Scandinavian / German design brands | Strong brand, retail presence | Real hand-hammered copper, artisan narrative, lower price for solid copper |
| Oriental / bazaar copper shops online | Wide range, low price | Modern minimalist design, German-standard service and legal compliance |

### Positioning

*Timeless copper craftsmanship for modern homes* — heritage technique, contemporary form, honest material. Price band €20–€150 for core items; a hero product (Luxury Copper Candelabra) anchors the premium tier.

### SWOT

| Strengths | Weaknesses |
| --- | --- |
| Genuine handcraft and own manufacturing; strong visual identity; unique products | New brand with no reviews; small catalog at launch; shipping from Egypt adds lead time and customs handling |
| **Opportunities** | **Threats** |
| Gifting seasons (Advent, Christmas, weddings); EU expansion via OSS; B2B hospitality; Arabic-speaking niche underserved | Copper price volatility; cheap imitations; strict German consumer law (Abmahnung risk); return costs on fragile items |

## Scope & phasing

Phase 1 ships a complete shopping experience that ends in an order request instead of a payment; every later phase switches features on without changing the design.

### In scope — Phase 1 (MVP)

- Home, Shop (listing + filters), Product detail, Search, Wishlist (local, no login required)
- Cart and 3-step checkout: Contact & address → Delivery → Review & send request
- Order request confirmation page + confirmation email to customer and to Mermok
- Manufacturing, About, Contact / custom request, FAQ, legal pages
- Optional customer account (order history, addresses, wishlist sync)
- Languages DE (default), EN, AR (RTL); currency EUR only
- Simple admin: products, stock, order requests and their status, content pages (Refine admin dashboard on the NestJS API)

### Out of scope — Phase 1

- Online payment capture, refunds via PSP
- Shipping outside Germany, multi-currency
- Reviews/ratings import, loyalty, gift cards
- B2B price lists and quotes portal

### Phase 2 — Online payment (target: 3 months after launch)

Add a Payment step to checkout (PayPal, credit/debit card via Stripe or Mollie, Apple Pay, Google Pay; optional Klarna). The final button changes from "Bestellanfrage senden" to "Zahlungspflichtig bestellen". Order status moves automatically to *Paid*.

### Phase 3 — EU expansion & growth

Shipping to AT, NL, FR, BE; OSS VAT; FR/NL languages; product reviews; gift cards; B2B custom-order workflow.

## Functional requirements

46 requirements across 9 modules; Must = Phase 1 launch blocker, Should = Phase 1 if time allows, Could = Phase 2+.

| ID | Module | Requirement | Priority |
| --- | --- | --- | --- |
| FR-01 | Global | Sticky header: logo, nav (Home, Products ▾, Manufacturing, About, Contact), search, wishlist, cart with count badge, language switcher DE/EN/AR | Must |
| FR-02 | Global | Products mega-menu listing categories with thumbnail | Should |
| FR-03 | Global | Footer: nav, legal links (Impressum, Datenschutz, AGB, Widerruf, Versand & Zahlung), social icons, newsletter field | Must |
| FR-04 | Global | Cookie consent banner (accept / reject / settings) before any non-essential tracking | Must |
| FR-05 | Global | Language switch keeps the user on the same page; AR mirrors layout (RTL) | Must |
| FR-06 | Home | Hero with headline, tagline, CTA "Explore our collection", hero image | Must |
| FR-07 | Home | Featured products carousel (arrows, dots, swipe, centre card emphasised) | Must |
| FR-08 | Home | Category tiles (Candleholders, Table & Kitchen, Decor & Vases) | Should |
| FR-09 | Home | Craftsmanship video teaser + 4-step manufacturing process strip | Must |
| FR-10 | Home | Trust bar: handmade, 100% copper, free shipping threshold, 14-day returns | Must |
| FR-11 | Home | Contact / custom request block (name, email, product select, message) | Must |
| FR-12 | Shop | Product grid 3–4 columns desktop, 2 mobile; 12 per page with "Load more" | Must |
| FR-13 | Shop | Filters: category, price range, finish, size; active filter chips; clear all | Must |
| FR-14 | Shop | Sort: featured, newest, price asc/desc | Must |
| FR-15 | Shop | Product card: image (hover = second image), name, material, price incl. VAT, wishlist heart, quick add | Must |
| FR-16 | Product | Gallery: main image + thumbnails, zoom, swipe on mobile | Must |
| FR-17 | Product | Title, subtitle, price "inkl. MwSt., zzgl. Versand", stock status, delivery estimate | Must |
| FR-18 | Product | Variant selection (finish / size) when applicable, quantity stepper | Must |
| FR-19 | Product | Add to cart (opens mini-cart drawer), wishlist toggle | Must |
| FR-20 | Product | Spec list: material, dimensions, weight, finish, manufacturing; care instructions accordion | Must |
| FR-21 | Product | Craftsmanship video block and process strip | Should |
| FR-22 | Product | Related products carousel "You may also like" | Must |
| FR-23 | Product | Gift wrap option (+€4.90) | Could |
| FR-24 | Cart | Mini-cart drawer and full cart page: line items, qty edit, remove, subtotal, shipping, VAT included, total | Must |
| FR-25 | Cart | Free-shipping progress bar (threshold €100, configurable) | Should |
| FR-26 | Cart | Coupon code field | Could |
| FR-27 | Checkout | Guest checkout; optional account creation after submit | Must |
| FR-28 | Checkout | Step 1 contact & address with German address validation (PLZ 5 digits) | Must |
| FR-29 | Checkout | Step 2 delivery method (DHL Standard, DHL Express) with price and ETA | Must |
| FR-30 | Checkout | Step 3 review: items, address, delivery, note field; accept AGB and Widerruf checkbox; button "Bestellanfrage senden" | Must |
| FR-31 | Checkout | Phase 2: payment step (PayPal, card, Apple Pay, Google Pay) and "Zahlungspflichtig bestellen" | Could |
| FR-32 | Order | Confirmation page with request number, summary, next steps timeline | Must |
| FR-33 | Order | Emails: request received (customer), new request (Mermok), request confirmed with payment instructions, shipped with tracking | Must |
| FR-34 | Account | Register / login (email + password; magic link optional) | Should |
| FR-35 | Account | Dashboard: orders & status, addresses, profile, wishlist, logout, delete account (GDPR) | Should |
| FR-36 | Wishlist | Add/remove from card and PDP; stored locally, synced on login; move to cart | Must |
| FR-37 | Search | Overlay with live suggestions (products, categories); results page with filters; empty state | Must |
| FR-38 | Content | Manufacturing page: video, 4-step process detail, workshop gallery, artisan quotes | Must |
| FR-39 | Content | About page: story, values, team/workshop, numbers | Must |
| FR-40 | Content | Contact page: form with topic (General, Order, Custom request, B2B), contact details, map, FAQ link | Must |
| FR-41 | Content | FAQ with categories (Shipping, Returns, Care, Custom orders) | Should |
| FR-42 | Content | 404 page with search and featured products | Must |
| FR-43 | Newsletter | Double opt-in signup | Should |
| FR-44 | Admin | Manage products (3 languages), categories, stock, prices | Must |
| FR-45 | Admin | Order request inbox with status: New → Confirmed → Awaiting payment → Paid → Shipped → Completed / Cancelled | Must |
| FR-46 | Admin | Edit CMS content: hero, banners, FAQ, legal pages | Must |

## Non-functional requirements

| ID | Area | Requirement |
| --- | --- | --- |
| NFR-01 | Performance | LCP < 2.5 s, CLS < 0.1, INP < 200 ms on 4G mobile; images in AVIF/WebP with responsive `srcset`; lazy-load below the fold |
| NFR-02 | Responsive | Breakpoints: 375 (mobile), 768 (tablet), 1024 (small desktop), 1440 (design desktop); max content width 1240 px |
| NFR-03 | i18n | DE default at `/de/`, EN at `/en/`, AR at `/ar/` with `dir="rtl"`; all strings in translation files; hreflang tags; German number/date format (1.234,56 €) for DE, Western digits in AR |
| NFR-04 | RTL | Use CSS logical properties (`margin-inline-start`, `inset-inline-end`); mirror arrows, carousels, breadcrumbs, step indicators; never mirror logos, product photos or the play icon |
| NFR-05 | Typography AR | Arabic font pairing: Noto Naskh Arabic (headings) + IBM Plex Sans Arabic (body) |
| NFR-06 | Accessibility | WCAG 2.2 AA (required in Germany for B2C e-commerce under the BFSG since June 2025): contrast ≥ 4.5:1, focus rings, keyboard carousel, alt text, form labels and errors |
| NFR-07 | SEO | SSR/SSG pages, semantic HTML, Product + BreadcrumbList + Organization schema.org JSON-LD, sitemap.xml per language, clean slugs |
| NFR-08 | Security | HTTPS/HSTS, CSP, rate-limited forms, honeypot + privacy-friendly captcha (Friendly Captcha), no PSP card data stored (Phase 2, PCI via hosted fields) |
| NFR-09 | Privacy | EU hosting (Frankfurt region), no Google Fonts from Google CDN (self-host), analytics only after consent (or cookieless Plausible) |
| NFR-10 | Availability | 99.9% uptime; daily backups kept 30 days |
| NFR-11 | Maintainability | Component library matching the design system tokens 1:1; Storybook for components |
| NFR-12 | Browser support | Last 2 versions of Chrome, Safari (incl. iOS), Firefox, Edge; Samsung Internet |

**Recommended stack:** Next.js (App Router) + Tailwind with design tokens, React + TypeScript storefront, NestJS (TypeScript) REST API with Prisma and PostgreSQL, Next.js + Refine admin dashboard in one pnpm/Turborepo monorepo, Cloudflare R2 for media, Brevo for email, packaged with Docker and hosted free at launch. Details and reasoning: Mermok — Technical Architecture & Implementation Plan (this supersedes earlier stack notes).

## German legal & compliance

German B2C shops face active enforcement (Abmahnungen), so every item below is a launch blocker and is already placed in the designs. Final texts must be reviewed by a German e-commerce lawyer or a legal-text service (e.g. Händlerbund, IT-Recht Kanzlei).

| Topic | Requirement | Where in the UI |
| --- | --- | --- |
| Prices & VAT | Show gross prices incl. 19% MwSt.; note "inkl. MwSt., zzgl. Versandkosten" linked to shipping page (PAngV) | Product card, PDP, cart, checkout |
| Delivery time | State delivery time before checkout (e.g. "Lieferzeit 3–5 Werktage") | PDP, cart, checkout step 2 |
| Impressum | Company name, legal form, address, managing director, email, phone, register no., VAT ID (§5 DDG); max. 2 clicks from every page | Footer |
| Privacy | Datenschutzerklärung (GDPR), consent before non-essential cookies (TDDDG), data-processing agreements with all processors | Footer, cookie banner, forms (privacy note under every form) |
| AGB & withdrawal | AGB, Widerrufsbelehrung + Muster-Widerrufsformular; 14-day right of withdrawal | Footer, checkout review checkbox |
| Withdrawal button | Since 19 June 2026 a clearly labelled "Vertrag widerrufen" function must be reachable during the withdrawal period, with a confirmation step and an automatic receipt email (§356a BGB) | Footer link "Vertrag widerrufen" → withdrawal form page; account order detail |
| Order button | Phase 1: "Bestellanfrage senden" (not a binding purchase). Phase 2: "Zahlungspflichtig bestellen" (§312j BGB) | Checkout review |
| Product safety (GPSR) | Each product page shows manufacturer name, postal + email address and, because the manufacturer is outside the EU, the EU responsible person; safety/care warnings in German | PDP "Product safety" accordion |
| Packaging (VerpackG) | Register with LUCID and join a dual system before shipping in Germany | Back office (no UI) |
| Food contact | Copper items touching food (trays, cups) need food-contact compliance (EU 1935/2004) or a "decorative only, not for food" warning | PDP spec list |
| Import | Goods from Egypt: customs duty + import VAT; recommend an EU stock/fulfilment partner so delivery stays 2–5 days | Back office |
| Accessibility | BFSG / WCAG 2.2 AA plus an accessibility statement page | Footer |

Sources: [IHK Frankfurt – Widerrufsbutton](https://www.frankfurt-main.ihk.de/recht/uebersicht-alle-rechtsthemen/vertragsrecht-und-e-commerce-recht/rechtliche-anforderungen-fuer-online-shops/uebersicht/widerrufsbutton-6933526), [IHK Chemnitz – Änderungen des Widerrufsrechts](https://www.ihk.de/chemnitz/recht-und-steuern/rechtsinformationen/internetrecht/widerrufs-button-6960574), [CMS – GPSR overview](https://cms.law/en/gbr/legal-updates/the-new-eu-general-product-safety-regulation-what-you-need-to-know). Not legal advice.

## Sitemap, flows & page inventory

The site has 15 pages, 4 overlays and 3 languages; every page below is designed in the [Mermok — Web Shop UI](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W) file and built from the [Mermok design system](https://claude.ai/artifact/NpwrxzmhMaR68An1tx7mja).

&#91;embedded content: purchase flow · 3 checkout steps + Phase 2 payment slot\]

In Phase 1 the customer jumps from Delivery straight to Review; Phase 2 switches on the dashed Payment step and the button becomes "Zahlungspflichtig bestellen".

| Page | URL (DE) | Purpose | Requirements | Design |
| --- | --- | --- | --- | --- |
| Home | `/de/` | Brand story, featured products, process, contact | FR-06–FR-11 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Main) · [Mobile](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Home) |
| Shop | `/de/shop/` | Listing with filters and sort | FR-12–FR-15 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Shop) · [Mobile](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Shop) |
| Product detail | `/de/p/{slug}` | Gallery, specs, add to cart, GPSR info | FR-16–FR-23 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Product) · [Mobile AR](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Product-AR) |
| Cart | `/de/warenkorb` | Edit items, totals, free-shipping bar | FR-24–FR-26 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Cart) · [Mobile](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Cart) · [Mini-cart](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-State-MiniCart) |
| Checkout 1–3 | `/de/kasse/...` | Address, delivery, review & send | FR-27–FR-31 | [Address](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Checkout) · [Delivery](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-CheckoutDelivery) · [Review](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-CheckoutReview) · [Review DE mobile](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Review-DE) |
| Confirmation | `/de/kasse/danke` | Request number, next steps | FR-32–FR-33 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Confirmation) |
| Manufacturing | `/de/herstellung` | 4-step process, film, custom orders | FR-38 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Manufacturing) |
| About | `/de/ueber-uns` | Story, values, workshop | FR-39 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-About) |
| Contact | `/de/kontakt` | Form with topics, FAQ | FR-40–FR-41 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Contact) |
| Withdraw from contract | `/de/widerruf` | Legal withdrawal button flow | Legal (§356a BGB) | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Withdrawal) |
| Account | `/de/konto` | Orders, addresses, withdrawal | FR-34–FR-35 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Account) |
| Wishlist | `/de/merkliste` | Saved items, empty state | FR-36 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Wishlist) |
| Search | `/de/suche?q=` | Results, overlay, empty state | FR-37 | [Results](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Search) · [Overlay](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-State-Search) |
| 404 | any | Recovery with search and bestsellers | FR-42 | [Desktop](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-NotFound) |
| Legal pages | `/de/impressum`, `/datenschutz`, `/agb`, `/widerrufsbelehrung`, `/versand` | Text pages from CMS, same layout as 404 header/footer | FR-46 | Text template |
| Overlays | — | Mega-menu, mobile menu, cookie consent | FR-02, FR-04 | [Mega-menu](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-State-MegaMenu) · [Mobile menu](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-Mobile-Menu) · [Cookie](https://claude.ai/artifact/4yFirEm8zBEwCnMuM1zB3W#artboard-State-Cookie) |

## Data model, integrations, KPIs & risks

### Core entities

| Entity | Key fields |
| --- | --- |
| Product | id, slug{de,en,ar}, name{de,en,ar}, subtitle, description, category\_id, price\_eur (gross), compare\_at\_price, stock\_qty, status, images\[\], video\_url, material, dimensions\_cm{h,w,d}, weight\_g, finish, manufacturing, care{de,en,ar}, safety\_info, food\_safe (bool), featured (bool) |
| Variant | id, product\_id, sku, option (finish/size), price\_delta, stock\_qty |
| Category | id, slug, name{de,en,ar}, image, sort |
| Customer | id, email, name, phone, locale, addresses\[\], marketing\_opt\_in, created\_at |
| OrderRequest | id (MRK-2026-00042), customer, items\[\], subtotal, shipping, vat\_included, total, delivery\_method, note, status, payment\_method (Phase 2), payment\_status, tracking\_no, locale, created\_at |
| Withdrawal | id, order\_id, items\[\], reason (optional), received\_at, receipt\_sent\_at |
| Inquiry | id, topic, name, email, product\_id?, message, created\_at |

### Integrations

| Integration | Phase | Purpose |
| --- | --- | --- |
| NestJS API (TypeScript) + Refine admin dashboard (Next.js) | 1 | Products, order requests, content, legal texts, translations in 3 languages |
| Cloudflare R2 (S3 API) | 1 | Product photos, nightly database backups |
| Transactional email (Brevo, EU) | 1 | Order request, confirmation, shipping, withdrawal receipt |
| DHL Parcel DE API | 1 | Labels and tracking |
| Consent manager (Usercentrics / Cookiebot) | 1 | GDPR/TDDDG consent |
| Analytics (Plausible or GA4 with consent) | 1 | Funnel tracking |
| PayPal, Stripe/Mollie (cards, Apple Pay, Google Pay, Klarna) | 2 | Online payment |
| Trusted Shops or Google reviews | 3 | Trust and ratings |

### KPIs (first 6 months)

| KPI | Target |
| --- | --- |
| Order requests per month | 25 by month 3, 60 by month 6 |
| Request → paid order rate (Phase 1) | ≥ 60% |
| Online conversion rate (Phase 2) | ≥ 1.5% |
| Average order value | ≥ €85 |
| Return / withdrawal rate | ≤ 5% |
| Mobile Lighthouse performance | ≥ 90 |

### Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Manual order-request flow loses buyers who expect instant payment | Lower conversion | Reply within 4 business hours; move to Phase 2 early if request→paid < 50% |
| Long delivery from Egypt | Cancellations, bad reviews | EU stock of bestsellers; show honest delivery times |
| Legal non-compliance | Abmahnung costs | Lawyer-reviewed legal texts and a pre-launch audit |
| Copper tarnish complaints | Returns | Clear care guide, optional lacquered finish variant |
| Breakage in transit | Returns, cost | Tested packaging; transport insurance |

### Assumptions & open questions

- [ ] Legal entity selling to Germany: German GmbH/UG or Egyptian company with an EU responsible person?
- [ ] Where is stock held — Egypt or an EU warehouse?
- [ ] Final catalog size at launch (assumed 12–20 products, 3 categories)
- [ ] Free-shipping threshold and shipping prices (assumed €4.90 standard, free above €100)
- [ ] Platform decision: resolved — Next.js (React, TypeScript) + NestJS API + Refine admin (see architecture doc)
- [ ] Brand photography and workshop video availability
