# Button

Pill-shaped actions; one **primary** (ink) per view for the action the page exists for.

| Variant | Use | Spec |
| --- | --- | --- |
| primary | Explore collection, Add to cart, Send order request | 48px tall, padding 0 28px, `ink-900` fill, `ink-on-dark` text, Jost 500 15px, icon 18–22px, gap 8px |
| secondary | View details, Continue shopping | transparent, 1px `line-strong` border → `ink-900` on hover |
| link | Read our story, Edit | `copper-700`, underline offset 4px |
| icon | wishlist, carousel arrows, close | 44px circle, `surface` + 1px `line`; dark variant `ink-900`; active heart = `copper-500` |
| sm | Inside cards and the cart drawer | 40px tall, padding 0 20px, 14px |

States: hover (darken ink to #3d3029), focus (2px `copper-500` outline, offset 3px), disabled (`cream-200` fill, `ink-500` text), loading (spinner replaces icon, label stays). Full width on mobile for page-level CTAs. In RTL, trailing arrow icons flip.
