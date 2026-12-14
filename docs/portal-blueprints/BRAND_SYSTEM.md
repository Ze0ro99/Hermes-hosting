# Foresight Paths — Original Mainnet Brand System

This file is the canonical visual contract for the Mainnet shell and all nine portals. Do not create a different color identity for each portal. Portal distinction comes from names, information architecture, iconography and small semantic accents — not separate base palettes.

## Source of truth

Verified from `Ze0ro99/Foresight-Paths-M/app/globals.css` and `app/layout.tsx` on `main`:

| Token | Value | Use |
|---|---|---|
| `brand.background` | `#07070B` | Main page / app background |
| `brand.foreground` | `#F3F4F6` | Main text |
| `brand.primary` | `#9333EA` | Primary action, focus ring, brand emphasis |
| `brand.primary.selection` | `#9333EA / 30%` | Text selection background |
| `brand.primary.foreground` | `#FFFFFF` | Text/icons on primary action |
| `brand.displayFont` | `Cairo` | Display headings; source fallback `Noto Sans Arabic`, `Segoe UI`, system |
| `brand.bodyFont` | `IBM Plex Sans Arabic` | Arabic-first body UI; source fallbacks `Noto Sans Arabic`, `Noto Naskh Arabic`, `Segoe UI`, system |
| `brand.monoFont` | `IBM Plex Mono` | Tabular metrics, code, technical identifiers; source fallbacks `Cascadia Code`, `SFMono-Regular`, Consolas |

### Derived supporting tokens

These supporting values harmonize with the verified source colors. They are design-system additions, not claims that the Mainnet source file already defines these exact tokens.

| Token | Value |
|---|---|
| `surface.1` | `#0D0D13` |
| `surface.2` | `#101018` |
| `border.subtle` | `#282433` |
| `text.muted` | `#A1A1AA` |
| `brand.primary.hover` | `#A855F7` |
| `brand.primary.soft` | `#9333EA / 14%` |

## Rules for every repository

1. Import the shared token package (when provisioned) or copy the exact versioned token file. Do not invent a new portal palette.
2. Use the same dark foundation and primary purple in cards, buttons, active navigation, focus states, badges, empty states and modals.
3. Preserve Cairo for headings and Arabic-first body typography. For Latin text, allow the exact system fallbacks from the Mainnet CSS. Use IBM Plex Mono for numeric/technical data.
4. Support Arabic RTL and English LTR at every breakpoint, including tables, chart axes/legends, breadcrumbs, keyboard navigation, drawers, forms and modal placement.
5. Provide system/light/dark modes. Dark mode is the Foresight original; light mode may be offered as a controlled alternate while retaining the same purple brand accent and accessible contrast.
6. Use a consistent semantic 24×24 SVG icon system, 1.75–2px strokes, rounded joins/caps where appropriate. Avoid mixing icon families or emoji with functional icons.
7. Minimum touch target 44×44px. Visible keyboard focus, reduced motion, proper labels, high contrast and non-color status cues are required.
8. Distinguish live/verified, prototype, draft, unavailable, stale and blocked states with words/icons. Never use a bright success color to imply a network/payment state without backend proof.
9. Portal icons may have a quiet purple halo/accent; do not assign a different permanent palette per portal.

## Verified 4D network-flow semantic colors

These colors are not decorative. Apply them only when authoritative transaction provenance is established by a trusted chain/app source. Unknown values remain neutral.

| Flow meaning | Color | Evidence required |
|---|---|---|
| Verified Foresight app Pi receipt | Purple `#9333EA` / gold line only if the verified receipt classification specifies it | App-owned receipt record joined to verified completed Pi payment, correct network and transaction |
| Verified Pi wallet transfer | Green `#22C55E` | Confirmed transfer operation and network |
| Verified incoming app flow / secondary address | Turquoise `#22D3EE` | Source metadata proves this class; do not infer from address shape alone |
| Confirmed mining-origin Pi | Purple `#A855F7` | Authoritative mining provenance from trusted data source; never infer from public transfer alone |
| Authoritatively restricted/violating account | Red `#EF4444` | Official restriction evidence and permitted display policy |
| Unknown/unclassified | Muted `#71717A` | Default when evidence is absent, ambiguous or stale |

Never deanonymize users or infer personal identities. Public transaction metadata does not prove mining origin, P2P context, violation status or personal identity. No wallet label may be colored red without authoritative restriction evidence.

## Required brand review gate

Before any portal preview or deployment:
- [ ] CSS variables match this document.
- [ ] Cairo / Arabic body / Mono font fallback stack verified.
- [ ] Dark desktop, mobile portrait, RTL Arabic and LTR English screenshots checked.
- [ ] All icons share size and stroke weight.
- [ ] Contrast, focus, reduced motion and 44px touch target checks pass.
- [ ] No fabricated live activity/provenance or misleading status colors.
- [ ] Shared shell stays the source of truth for theme, locale, Pi auth, receipts and subscription state.
