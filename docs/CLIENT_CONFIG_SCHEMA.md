# Play Brand `client_config.json` Multi-Shop Factory Schema Guide

Version: `1.0.0` (extended with `venueWorlds` and `studioPlates`)
Updated: 26 December 2026 (CET)
Scope: Multi-shop configuration contract for `Nicolaimoelle/playbrand-living-demos` and future Play Brand client webshops (UK, EU, and Denmark).

All modelled prices, margins, delivery thresholds, and venue counts shown in this guide and in demo fixtures are `EXAMPLE DATA`. All commercial terms (including the proposed 3,999 GBP introductory deployment package plus profit or bulk-sales share) are `PROPOSED, requires UK solicitor review`.

---

## 1. Core Architectural Principle: Zero Hard-Coded Client Logic

Every shared HTML page, CSS stylesheet, and JavaScript module in `playbrand-living-demos` must contain **zero** client-specific brand names, product titles, catalogue paths, or domain strings. Switching the active shop requires only swapping `client_config.json` (or passing `?config=<slug>` in the URL, resolved by `assets/js/client-config.js` to `./configs/<slug>.client_config.json`).

Automated enforcement in `tests/verify.test.mjs`:
- **Schema check (`scripts/schema-validator.mts`):** Validates every config file, its referenced catalogue JSON, and every local asset path on disk.
- **Flagship-leak check:** Scans every shared HTML, CSS, JS, and template file for client-specific product or brand strings.
- **Physical swap proof:** Copies `configs/example-shop.client_config.json` to `client_config.json` in an isolated temp directory and verifies full hydration (`Alder & Loom Studio`, `EXAMPLE DATA`) with zero leaks.
- **UK/EU compliance gate:** Enforces British English, two-word `Play Brand`, ISO currency letters (`GBP`, `EUR`, `DKK`, `USD`), `layered` terminology, zero emoji, zero medical claims, zero allergen-absence claims, self-serve CTAs only (no call-booking buttons), `EXAMPLE DATA`, and `PROPOSED, requires UK solicitor review`.

---

## 2. Top-Level Configuration Contract

Defined in `types/client-config.d.ts` and validated by `scripts/schema-validator.mts`:

| Top-level key | Required | Purpose |
| :--- | :---: | :--- |
| `schemaVersion` | Yes | Semantic version string (currently `"1.0.0"`). |
| `configId` | Yes | Lowercase kebab-case shop slug matching `configs/<slug>.client_config.json` (e.g. `"example-shop"`). |
| `isExampleData` | Yes | Boolean flag (`true` whenever demo or modelled figures are displayed). |
| `dataLabel` | Yes | Visible data provenance badge (`"EXAMPLE DATA"` for demos). |
| `brand` | Yes | Name, short name, domain, store URL, tagline, announcement bar, plural category noun, and hub card metadata. |
| `theme` | Yes | Industrial-design surface palette plus the single configurable `--shop-accent` hex colour. |
| `locale` | Yes | Base language (`"en-GB"`), currency letter code (`"GBP"`, `"EUR"`, `"DKK"`, or `"USD"`), free delivery threshold, country name, and region code. |
| `nav` | Yes | Top navigation items (`{ label, href }[]`). |
| `catalog` | Yes | Full-catalogue JSON `sourceUrl`, `defaultPackLabel`, `packSizes[]` (`{ label, multiplier }`), and `categoriesOrder[]`. No artificial SKU cap. |
| `storefront` | Yes | Hero copy, self-serve CTAs, and `featuredProducts[]` (minimum 4 items with variants and `externalUseOnly` boolean). |
| `orbit` | Yes | 30-degree architectural orbit labels and search placeholder. |
| `stream` | Yes | Calm living side-stream rail copy and footer note. |
| `scrollStory` | Yes | Scroll-driven story chapters, stage frames, and cutout actors. |
| `alchemist` | Yes | Interactive blend lab configuration, meters, presets, and items. |
| `seasons` | Yes | Seasonal event overlays, stage backdrop, and product list. |
| `regionalDrop` | Yes | Regional map coordinates, mode copy, and products. |
| `stage3d` | Yes | 3D turntable showcase models (using `layeredLabel`, never prohibited terminology). |
| `ideas100` | Yes | Token map (`{{BRAND}}`, `{{DOMAIN}}`, `{{CURRENCY}}`, `{{SKU_1}}` to `{{SKU_6}}`) hydrating neutral templates. |
| `venueWorlds` | Optional (validated when present) | Config-driven Bulk-Venue World venue picker hub: hero cutouts, currency reference rates (`EXAMPLE DATA`), studio plate references, and per-venue world cards mapped to full-catalogue categories plus Zone B separation. |
| `studioPlates` | Optional (validated when present) | Zero-text backdrop plate registry (`id`, `label`, `surface`, `aspectRatio`, `honestScore`, `recommendedUse`, optional local asset path). |
| `commercialOffer` | Yes | Self-serve deployment overview with mandatory `legalMarker: "PROPOSED, requires UK solicitor review"` and `dataMarker: "EXAMPLE DATA"`. |

---

## 3. Industrial-Design Theme & `--shop-accent` Rules

`assets/css/pb-industrial.css` locks Play Brand's matte anodised obsidian and brushed light titanium architecture so every client webshop inherits Bang & Olufsen / Porsche restraint while retaining its own subtle accent identity:

```json
"theme": {
  "shopAccent": "#3E5C76",
  "ctaGold": "#C9A96E",
  "defaultSurface": "titanium",
  "darkSurface": "#0D0E10",
  "darkRaised": "#14161A",
  "lightSurface": "#F4F5F7",
  "lightRaised": "#FFFFFF"
}
```

- **`--shop-accent` (`theme.shopAccent`):** The **only** brand colour that changes per client webshop (strictly a 6-digit hex string). Used sparingly for eyebrow labels, active filter hairlines, focus rings, and 0-degree front markers.
- **Champagne Gold (`#C9A96E`):** Strictly reserved for the single primary basket or self-serve CTA button (`.pb-btn-cta`). Never used for decorative borders or secondary badges.
- **Locked surfaces & `1px` hairlines:** Obsidian (`#0D0E10` / `#14161A`) and Brushed Light Titanium (`#F4F5F7` / `#FFFFFF`) with razor-thin `1px` borders (`--pb-hairline` and `--pb-hairline-strong`) and `font-variant-numeric: tabular-nums`.
- **No serif font clutter:** Geometric sans stack only (`"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`).

---

## 4. Full Catalogue & Zone B (`externalUseOnly`) Compliance

Every product entry inside the catalogue JSON referenced by `catalog.sourceUrl` must satisfy `CatalogProduct`:

```json
{
  "id": "botanical-hand-wash",
  "name": "Botanical Hand Wash",
  "category": "Studio Care",
  "price": 18.0,
  "img": "assets/example/botanical-hand-wash.svg",
  "note": "Gentle plant-derived liquid hand wash in a refillable amber glass dispenser. EXTERNAL USE ONLY - NOT A FOOD.",
  "origin": "EXTERNAL USE ONLY - NOT A FOOD · EXAMPLE DATA · UK Crafted",
  "url": "https://example.com/shop/botanical-hand-wash",
  "externalUseOnly": true
}
```

- **Full-catalogue mapping:** Bulk-Venue Worlds filter `catalog.sourceUrl` by `categories` and `includeExternalZoneB` rather than capping to 4 or 6 hand-picked items.
- **Zone B separation rule:** Whenever `externalUseOnly: true` is present (for example skincare powders, mineral clays, bath salts, hand washes, or home fragrance), shared UI components must separate those items into a dedicated **Zone B** panel or ring and display the literal label `EXTERNAL USE ONLY - NOT A FOOD`.
- **UK/EU claim safety:** Neutral culinary, botanical, or lifestyle descriptions only. Zero medical or therapeutic claims; never claim products are allergen-free or free from nuts; flag EU Novel Food, VAT, or DDP/DAP customs rules for qualified UK/EU advisor review.

---

## 5. Currency & Localisation Rules

- **Letter codes only:** `PBClientConfig.formatMoney(amount, currency)` formats `GBP 12.99`, `EUR 14.50`, `DKK 110`, and `USD 16.00`. Never embed currency symbols in configs, copy, or buttons, and never duplicate the currency code in a CTA label.
- **Cross-border display rates:** When a Bulk-Venue World switches between `GBP`, `EUR`, and `DKK`, store explicit `currencyRates` in `venueWorlds` with `rateDate` (for example ECB reference rates of 24 December 2026) and mark every converted demo figure `EXAMPLE DATA`.

---

## 6. `venueWorlds` Section Schema (Bulk-Venue World Picker Hub)

Used by `venue-worlds.html` (`assets/js/venue-worlds.js`):

```json
"venueWorlds": {
  "pageTitle": "Bulk-Venue World Picker Hub",
  "eyebrow": "Alder & Loom Studio · Bulk-Venue World Hub",
  "headline": "Every hospitality and trade venue world, driven by one catalogue.",
  "lead": "Explore full-catalogue trade configurations with layered scroll depth and explicit compliance legends.",
  "defaultSurface": "obsidian",
  "rateReferenceNote": "Indicative conversion using ECB reference rates (24 Dec 2026) · EXAMPLE DATA",
  "currencyRates": {
    "GBP": 1.0,
    "EUR": 1.19,
    "DKK": 8.88
  },
  "heroCutoutIds": ["highland-earl-grey", "pour-over-carafe", "basalt-tea-canister"],
  "worlds": [
    {
      "id": "WORLD-HOTEL-TEA",
      "name": "Boutique Hotel Tea & Breakfast Service",
      "segment": "Hospitality",
      "summary": "Full loose-leaf tea and stoneware service configured for daily breakfast and lounge replenishment.",
      "categories": ["Loose-Leaf Tea", "Stoneware"],
      "includeExternalZoneB": false,
      "recommendedPlate": "IMG-PLATE-08",
      "cadence": "Weekly standing replenishment (EXAMPLE DATA)",
      "targetPackMultiplier": 2.4,
      "indicativeMarginPct": 68.0,
      "status": "ready",
      "previewHref": "storefront.html",
      "complianceFlags": [
        "All basket totals and margins are EXAMPLE DATA.",
        "Commercial terms: PROPOSED, requires UK solicitor review."
      ]
    }
  ]
}
```

Valid `status` values: `"ready"` (live interactive demo link), `"queued"` (mapped in the Play Brand refill queue), or `"advisor-review"` (cross-border VAT, customs, or regulatory note pending qualified advisor sign-off).

---

## 7. Onboarding a New Client Webshop (3-Step Clone Checklist)

1. **Duplicate neutral config and catalogue:**
   - Copy `configs/example-shop.client_config.json` to `configs/<new-shop>.client_config.json` and `configs/example-shop-catalog.json` to `configs/<new-shop>-catalog.json`.
   - Set `configId`, `brand`, `locale`, single `theme.shopAccent`, `catalog.sourceUrl`, `venueWorlds`, and `commercialOffer` (retaining `EXAMPLE DATA` and `PROPOSED, requires UK solicitor review`).
2. **Add real transparent cutouts (`assets/<new-shop>/*.webp`):**
   - Run the Colab `u2net` / true-colour pipeline (`README_COLAB_PIPELINE.md`), verify alpha edges and dimensions, and tag every non-food cosmetic/home-care SKU with `"externalUseOnly": true` and `EXTERNAL USE ONLY - NOT A FOOD`.
3. **Run the verification gate before opening a Draft PR:**
   - `npm run typecheck` (validates TypeScript interfaces, inline scripts, and JSON schemas)
   - `npm test` (verifies zero flagship leaks, physical `example-shop` swap, UK/EU compliance, and geometry invariants)
   - `npm run build` (verifies every static local HTML/asset reference and builds `dist/`)
   - Run desktop (`1280x800`) and mobile (`390x844`) browser visual QA across Obsidian, Titanium, Zone B, and `prefers-reduced-motion: reduce`; promote only `8+/10` builds as keepers.
