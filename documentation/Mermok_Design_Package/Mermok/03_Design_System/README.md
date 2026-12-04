# Mermok — design system

Mermok sells handcrafted, hand-hammered copper homeware (candelabras, candlesticks, napkin holders, vases, trays) to customers in Germany. The brand is **warm, calm and crafted**: cream grounds, copper light, serif headlines, generous space and photography that does the selling. Every screen should feel like a quiet showroom, not a marketplace.

This system is the single source for building the Mermok web shop. The screen designs live in the **Mermok — Web Shop UI** design file; the requirements live in the **Mermok — Business Analysis & BRD** doc. Build components from the tokens here — never paste raw hex values.

## Voice and content

- Languages: **German (default, `/de/`)**, English (`/en/`), Arabic (`/ar/`, right-to-left).
- Tone: calm, precise, proud of the craft. Short sentences. No exclamation marks, no urgency tricks ("Only today!"), no emoji.
- Lead with material and making: "Hand-hammered from pure copper" beats "Premium quality".
- Use the formal *Sie* in German ("Entdecken Sie die Kollektion").
- Buttons are verb-first, sentence case: "Add to cart" / "In den Warenkorb", "Send order request" / "Bestellanfrage senden".
- Product names are Title Case in EN, nouns as German grammar requires in DE.

| Context | EN | DE | AR |
| --- | --- | --- | --- |
| Hero CTA | Explore our collection | Kollektion entdecken | اكتشف مجموعتنا |
| PDP CTA | Add to cart | In den Warenkorb | أضف إلى السلة |
| Checkout final (Phase 1) | Send order request | Bestellanfrage senden | إرسال طلب الشراء |
| Checkout final (Phase 2) | Place order and pay | Zahlungspflichtig bestellen | اطلب وادفع الآن |
| Price note | incl. VAT, plus shipping | inkl. MwSt., zzgl. Versand | شامل ضريبة القيمة المضافة، غير شامل الشحن |
| Withdrawal | Withdraw from contract | Vertrag widerrufen | إلغاء العقد |

## Visual foundations

**Colour.** Cream (`cream-50`) is the page; `cream-100` bands alternate sections; white `surface` lifts cards. `ink-900` is text and the one dark button. Copper appears as *light*, not as a fill: icons, the active underline, the cart badge, a 1px copper hairline beside section titles, the featured card glow. Copper text below 24px always uses `copper-700` (6.1:1). Never place body text on `copper-500`.

**Type.** Headlines in *Cormorant Garamond* (500, sentence/Title case, no all caps); UI and body in *Jost*. Arabic swaps to *Noto Naskh Arabic* (display) and *IBM Plex Sans Arabic* (body) through the same family stacks — set `lang="ar"` and the stacks fall through. Self-host all fonts as woff2 (GDPR: no Google CDN). Line length 60–75 characters for paragraphs.

**Layout.** Desktop artboards are 1440 wide with a 1240 container and a 12-column grid (gutter 24). Mobile artboards are 375 wide, 20px side padding, 4-column grid (gutter 16). Section rhythm: `space-9` (96px) top/bottom on desktop, `space-7` (48px) on mobile.

**Surfaces.** Cards: `surface`, `radius-md`, `shadow-card`, no borders. Large panels (hero image, video banner, process strip, contact block): `radius-lg`. All buttons and arrows are pills (`radius-pill`). Hover lifts a card 4px and swaps to `shadow-raised` over `duration-base`.

**Imagery.** Warm, softly lit product photography on marble and cream linen, copper highlights, shallow depth of field. Product images are 4:5 on cards and 1:1 in the PDP gallery, on `cream-200` while loading. Process photography shows hands and tools — never faces in close-up without consent. Image files: AVIF/WebP, `srcset` at 1x/2x.

**Iconography.** [Lucide](https://lucide.dev) outline icons, 1.5px stroke, 20px in UI (24px in header), coloured `ink-900` or `copper-500`. Key icons: `search`, `shopping-bag`, `heart`, `user`, `globe`, `chevron-left/right/down`, `arrow-right`, `play`, `layers` (material), `ruler` (dimensions), `palette` (finish), `hammer` (manufacturing), `truck`, `shield-check`, `rotate-ccw` (returns), `mail`, `phone`, `map-pin`. Social: Instagram, Facebook, YouTube, LinkedIn.

**Logo.** The Mermok monogram (an interlaced "M") plus the serif wordmark MERMOK. *The final logo SVG must be supplied by the brand*; until then the designs use the wordmark set in Cormorant Garamond 600, letter-spacing 0.08em, beside a placeholder monogram square. Minimum height 28px; clear space = the height of the monogram.

## Focus and accessibility

- WCAG 2.2 AA is required (BFSG). All text pairs in this system's token notes meet 4.5:1.
- Focus ring: `outline: 2px solid var(--copper-500); outline-offset: 3px` on every interactive element; never remove outlines.
- Hit targets ≥ 44×44px on mobile (icon buttons are 44px circles).
- Carousels: arrows are buttons with labels, dots are a tablist, autoplay off, swipe on touch, keyboard arrows move one card.
- Every form field has a visible label; errors are text in `error-700` with an icon, announced with `aria-live="polite"`.

## Right-to-left (Arabic)

Set `<html lang="ar" dir="rtl">` and build with CSS logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-end`, `text-align: start`). Mirror: navigation order, breadcrumbs, carousel direction and arrow icons, step indicators, drawers (cart slides from the left), progress bars. Do **not** mirror: logo, product photos, the play icon, checkmarks, numbers, phone numbers and prices (write `79,00 €` with Western digits). Arabic text needs +2px line-height on body styles.

## Numbers, prices, dates

- DE: `1.234,56 €`, dates `20.11.2026`. EN: `€1,234.56`, `20 Nov 2026`. AR: `79,00 €` with Western digits, dates `20/11/2026`.
- Every price shows gross incl. 19% VAT. Product pages and cards link "inkl. MwSt., zzgl. Versand" to the shipping page.

## Component inventory

| Component | Where | Key states |
| --- | --- | --- |
| Header | All pages | default, scrolled (white, shadow), mobile with burger, search open |
| Button | Everywhere | primary (ink), secondary (outline), ghost/link, icon (circle); hover, focus, disabled, loading |
| ProductCard | Home carousel, Shop grid, related, wishlist, search | default, hover (second image), featured (glow), out of stock, wishlisted |
| CarouselControls | Home, PDP, related | prev/next circles, dots |
| FormField | Contact, checkout, account | text, email, select, textarea, checkbox, radio card; error, disabled |
| QuantityStepper | PDP, cart | min 1, max = stock |
| Badge | Cards, PDP | New, Bestseller, Handmade, Low stock, Sold out |
| CheckoutStepper | Checkout | 3 steps Phase 1 (4 with Payment in Phase 2) |
| OrderSummary | Cart, checkout, confirmation | with/without coupon, free-shipping bar |
| ProcessStep | Home, PDP, Manufacturing | 4 circles with arrows |
| Accordion | PDP details, FAQ | closed, open |
| Footer | All pages | newsletter, links, legal, social, bottom bar |

## Using this system (for implementation agents)

1. Load `tokens.css` (generated from `tokens.json`) and the fonts; map tokens into Tailwind's theme (`colors.cream.50 = var(--cream-50)` …) or CSS modules — never hard-code values.
2. Build each component from its README and preview in `components/` (class names in `bundle.css` are the reference implementation: `mk-btn`, `mk-card`, …).
3. Build pages exactly as the artboards in the design file: same order of sections, spacing and copy. Desktop = 1440 artboard, mobile = 375 artboard.
4. Test DE, EN and AR (RTL) for every page before release.
