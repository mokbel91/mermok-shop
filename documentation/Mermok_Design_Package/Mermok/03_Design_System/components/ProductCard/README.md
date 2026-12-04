# ProductCard

The product tile used in the home carousel, shop grid, related products, wishlist and search results.

- Container: `surface`, `radius-md`, `shadow-card`, overflow hidden. Grid widths: 4 columns at 1440 (≈292px), 3 at 1024, 2 on mobile (≈160px).
- Image: 4:5, `cream-200` while loading, object-fit cover. Hover (desktop) cross-fades to the second image over `duration-base` and lifts the card 4px with `shadow-raised`.
- Body: centered; name Cormorant Garamond 600 20/26 (mobile 17/22, max 2 lines); material line Jost 13px `ink-500` with the `layers` icon; price Jost 600 17px. Optional "ab" prefix when variants differ in price.
- Wishlist heart: 44px icon button top-end; filled `copper-500` when active.
- Badge top-start: Handmade / New (copper-100), Bestseller (dark), Sold out (muted; card at 75% opacity, quick-add hidden).
- **Featured** variant (center card in the home carousel): `shadow-glow`, scaled 1.06, name h4 22px.
- Whole card is one link to the PDP; the heart is a separate button (stop propagation).
