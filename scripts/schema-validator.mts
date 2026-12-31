import fs from "node:fs";
import path from "node:path";
import type { ClientConfig, CatalogProduct } from "../types/client-config.d.ts";

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;
const VALID_CURRENCIES = new Set(["GBP", "DKK", "USD"]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function assertString(errors: string[], obj: Record<string, unknown>, key: string, ctx: string): void {
  if (typeof obj[key] !== "string" || (obj[key] as string).trim().length === 0) {
    errors.push(`${ctx}.${key} must be a non-empty string`);
  }
}

function assertNumber(errors: string[], obj: Record<string, unknown>, key: string, ctx: string): void {
  if (typeof obj[key] !== "number" || Number.isNaN(obj[key])) {
    errors.push(`${ctx}.${key} must be a valid number`);
  }
}

function assertBoolean(errors: string[], obj: Record<string, unknown>, key: string, ctx: string): void {
  if (typeof obj[key] !== "boolean") {
    errors.push(`${ctx}.${key} must be a boolean`);
  }
}

function checkLocalAsset(errors: string[], rootDir: string, relPath: unknown, ctx: string): void {
  if (typeof relPath !== "string" || !relPath.trim()) {
    errors.push(`${ctx} asset path must be a non-empty string`);
    return;
  }
  if (/^(https?:|data:)/i.test(relPath)) return;
  const full = path.resolve(rootDir, relPath);
  if (!fs.existsSync(full)) {
    errors.push(`${ctx} references missing local asset: ${relPath}`);
  }
}

export function validateCatalog(raw: unknown, label: string, rootDir: string): string[] {
  const errors: string[] = [];
  if (!Array.isArray(raw) || raw.length === 0) {
    return [`${label}: must be a non-empty JSON array`];
  }
  raw.forEach((item, idx) => {
    const ctx = `${label}[${idx}]`;
    if (!isRecord(item)) {
      errors.push(`${ctx}: must be an object`);
      return;
    }
    const p = item as unknown as Record<string, unknown>;
    assertString(errors, p, "id", ctx);
    assertString(errors, p, "name", ctx);
    assertString(errors, p, "category", ctx);
    assertNumber(errors, p, "price", ctx);
    assertString(errors, p, "img", ctx);
    assertString(errors, p, "note", ctx);
    assertString(errors, p, "origin", ctx);
    assertString(errors, p, "url", ctx);
    assertBoolean(errors, p, "externalUseOnly", ctx);
    checkLocalAsset(errors, rootDir, p.img, `${ctx}.img`);
  });
  return errors;
}

export function validateClientConfig(raw: unknown, label: string, rootDir: string): string[] {
  const errors: string[] = [];
  if (!isRecord(raw)) {
    return [`${label}: root must be an object`];
  }

  const cfg = raw as unknown as ClientConfig & Record<string, unknown>;
  assertString(errors, cfg, "schemaVersion", label);
  assertString(errors, cfg, "configId", label);
  assertBoolean(errors, cfg, "isExampleData", label);
  assertString(errors, cfg, "dataLabel", label);

  // brand
  if (!isRecord(cfg.brand)) {
    errors.push(`${label}.brand must be an object`);
  } else {
    const b = cfg.brand as unknown as Record<string, unknown>;
    for (const k of ["name", "shortName", "domain", "storeUrl", "tagline", "announcement", "categoryPlural", "hubKicker", "hubTitle", "hubDescription", "hubBadge", "hubThumb"]) {
      assertString(errors, b, k, `${label}.brand`);
    }
    checkLocalAsset(errors, rootDir, b.hubThumb, `${label}.brand.hubThumb`);
  }

  // theme
  if (!isRecord(cfg.theme)) {
    errors.push(`${label}.theme must be an object`);
  } else {
    const t = cfg.theme as unknown as Record<string, unknown>;
    if (typeof t.shopAccent !== "string" || !HEX_COLOR_RE.test(t.shopAccent)) {
      errors.push(`${label}.theme.shopAccent must be a 6-digit hex colour`);
    }
    if (t.ctaGold !== "#C9A96E") {
      errors.push(`${label}.theme.ctaGold must be "#C9A96E"`);
    }
    if (t.darkSurface !== "#0D0E10" || t.darkRaised !== "#14161A") {
      errors.push(`${label}.theme dark surfaces must be #0D0E10 / #14161A`);
    }
    if (t.lightSurface !== "#F4F5F7" || t.lightRaised !== "#FFFFFF") {
      errors.push(`${label}.theme light surfaces must be #F4F5F7 / #FFFFFF`);
    }
  }

  // locale
  if (!isRecord(cfg.locale)) {
    errors.push(`${label}.locale must be an object`);
  } else {
    const loc = cfg.locale as unknown as Record<string, unknown>;
    if (loc.language !== "en-GB") {
      errors.push(`${label}.locale.language must be "en-GB"`);
    }
    if (typeof loc.currency !== "string" || !VALID_CURRENCIES.has(loc.currency)) {
      errors.push(`${label}.locale.currency must be GBP, DKK, or USD`);
    }
    assertNumber(errors, loc, "freeDeliveryThreshold", `${label}.locale`);
  }

  // catalog
  if (!isRecord(cfg.catalog)) {
    errors.push(`${label}.catalog must be an object`);
  } else {
    const cat = cfg.catalog as unknown as Record<string, unknown>;
    assertString(errors, cat, "sourceUrl", `${label}.catalog`);
    checkLocalAsset(errors, rootDir, cat.sourceUrl, `${label}.catalog.sourceUrl`);
    if (!Array.isArray(cat.packSizes) || cat.packSizes.length === 0) {
      errors.push(`${label}.catalog.packSizes must be a non-empty array`);
    }
  }

  // storefront
  if (!isRecord(cfg.storefront) || !Array.isArray(cfg.storefront.featuredProducts) || cfg.storefront.featuredProducts.length < 4) {
    errors.push(`${label}.storefront.featuredProducts must contain at least 4 products`);
  } else {
    cfg.storefront.featuredProducts.forEach((fp, i) => {
      const ctx = `${label}.storefront.featuredProducts[${i}]`;
      const rec = fp as unknown as Record<string, unknown>;
      assertString(errors, rec, "id", ctx);
      assertString(errors, rec, "name", ctx);
      assertNumber(errors, rec, "price", ctx);
      assertBoolean(errors, rec, "externalUseOnly", ctx);
      checkLocalAsset(errors, rootDir, rec.img, `${ctx}.img`);
    });
  }

  // scrollStory
  if (!isRecord(cfg.scrollStory)) {
    errors.push(`${label}.scrollStory must be an object`);
  } else {
    checkLocalAsset(errors, rootDir, cfg.scrollStory.spoonImg, `${label}.scrollStory.spoonImg`);
    cfg.scrollStory.stageFrames.forEach((f, i) => checkLocalAsset(errors, rootDir, f.src, `${label}.scrollStory.stageFrames[${i}]`));
    cfg.scrollStory.actorImages.forEach((a, i) => checkLocalAsset(errors, rootDir, a.src, `${label}.scrollStory.actorImages[${i}]`));
    cfg.scrollStory.chapters.forEach((c, i) => checkLocalAsset(errors, rootDir, c.img, `${label}.scrollStory.chapters[${i}]`));
  }

  // alchemist
  if (!isRecord(cfg.alchemist) || !Array.isArray(cfg.alchemist.items) || cfg.alchemist.items.length < 3) {
    errors.push(`${label}.alchemist.items must contain at least 3 items`);
  } else {
    cfg.alchemist.items.forEach((it, i) => {
      const ctx = `${label}.alchemist.items[${i}]`;
      const rec = it as unknown as Record<string, unknown>;
      assertBoolean(errors, rec, "externalUseOnly", ctx);
      checkLocalAsset(errors, rootDir, rec.img, `${ctx}.img`);
    });
  }

  // seasons
  if (!isRecord(cfg.seasons)) {
    errors.push(`${label}.seasons must be an object`);
  } else {
    checkLocalAsset(errors, rootDir, cfg.seasons.stageBg, `${label}.seasons.stageBg`);
    for (const [pk, pv] of Object.entries(cfg.seasons.props)) {
      checkLocalAsset(errors, rootDir, pv, `${label}.seasons.props.${pk}`);
    }
    cfg.seasons.products.forEach((p, i) => checkLocalAsset(errors, rootDir, p.img, `${label}.seasons.products[${i}]`));
  }

  // regionalDrop
  if (!isRecord(cfg.regionalDrop)) {
    errors.push(`${label}.regionalDrop must be an object`);
  } else {
    checkLocalAsset(errors, rootDir, cfg.regionalDrop.mapImg, `${label}.regionalDrop.mapImg`);
    checkLocalAsset(errors, rootDir, cfg.regionalDrop.santaImg, `${label}.regionalDrop.santaImg`);
    checkLocalAsset(errors, rootDir, cfg.regionalDrop.bowImg, `${label}.regionalDrop.bowImg`);
    checkLocalAsset(errors, rootDir, cfg.regionalDrop.batteryImg, `${label}.regionalDrop.batteryImg`);
    cfg.regionalDrop.products.forEach((p, i) => checkLocalAsset(errors, rootDir, p.img, `${label}.regionalDrop.products[${i}]`));
  }

  // stage3d
  if (!isRecord(cfg.stage3d) || !Array.isArray(cfg.stage3d.models) || cfg.stage3d.models.length < 3) {
    errors.push(`${label}.stage3d.models must contain at least 3 models`);
  } else {
    cfg.stage3d.models.forEach((m, i) => {
      const ctx = `${label}.stage3d.models[${i}]`;
      const rec = m as unknown as Record<string, unknown>;
      assertBoolean(errors, rec, "externalUseOnly", ctx);
      if (typeof m.currency !== "string" || !VALID_CURRENCIES.has(m.currency)) {
        errors.push(`${ctx}.currency must be GBP, DKK, or USD`);
      }
    });
  }

  // ideas100
  if (!isRecord(cfg.ideas100)) {
    errors.push(`${label}.ideas100 must be an object`);
  } else {
    checkLocalAsset(errors, rootDir, cfg.ideas100.stageBg, `${label}.ideas100.stageBg`);
    for (const [pk, pv] of Object.entries(cfg.ideas100.props)) {
      checkLocalAsset(errors, rootDir, pv, `${label}.ideas100.props.${pk}`);
    }
    cfg.ideas100.products.forEach((p, i) => checkLocalAsset(errors, rootDir, p.img, `${label}.ideas100.products[${i}]`));
  }

  // commercialOffer
  if (!isRecord(cfg.commercialOffer)) {
    errors.push(`${label}.commercialOffer must be an object`);
  } else {
    const co = cfg.commercialOffer;
    if (co.legalMarker !== "PROPOSED, requires UK solicitor review") {
      errors.push(`${label}.commercialOffer.legalMarker must equal "PROPOSED, requires UK solicitor review"`);
    }
    if (co.dataMarker !== "EXAMPLE DATA") {
      errors.push(`${label}.commercialOffer.dataMarker must equal "EXAMPLE DATA"`);
    }
    if (!co.introFeeText.includes("PROPOSED, requires UK solicitor review")) {
      errors.push(`${label}.commercialOffer.introFeeText must include "PROPOSED, requires UK solicitor review"`);
    }
    if (!co.termsText.includes("PROPOSED, requires UK solicitor review")) {
      errors.push(`${label}.commercialOffer.termsText must include "PROPOSED, requires UK solicitor review"`);
    }
    if (!co.termsText.includes("EXAMPLE DATA")) {
      errors.push(`${label}.commercialOffer.termsText must include "EXAMPLE DATA"`);
    }
  }

  // simsWorld (optional)
  if (cfg.simsWorld !== undefined) {
    if (!isRecord(cfg.simsWorld)) {
      errors.push(`${label}.simsWorld must be an object`);
    } else {
      const sw = cfg.simsWorld as unknown as Record<string, unknown>;
      assertString(errors, sw, "eyebrow", `${label}.simsWorld`);
      assertString(errors, sw, "title", `${label}.simsWorld`);
      assertString(errors, sw, "subtitle", `${label}.simsWorld`);
      assertNumber(errors, sw, "vatRatePct", `${label}.simsWorld`);
      if (!Array.isArray(sw.packTiers) || sw.packTiers.length < 2) {
        errors.push(`${label}.simsWorld.packTiers must contain at least 2 tiers`);
      }
      if (!Array.isArray(sw.venues) || sw.venues.length === 0) {
        errors.push(`${label}.simsWorld.venues must be a non-empty array`);
      } else {
        sw.venues.forEach((v, vi) => {
          const vCtx = `${label}.simsWorld.venues[${vi}]`;
          if (!isRecord(v)) {
            errors.push(`${vCtx} must be an object`);
            return;
          }
          assertString(errors, v, "id", vCtx);
          assertString(errors, v, "code", vCtx);
          assertString(errors, v, "title", vCtx);
          assertString(errors, v, "allergenNotice", vCtx);
          assertString(errors, v, "euAdvisorNote", vCtx);
          assertBoolean(errors, v, "hasZoneB", vCtx);
          if (!Array.isArray(v.stations) || v.stations.length === 0) {
            errors.push(`${vCtx}.stations must be a non-empty array`);
          } else {
            v.stations.forEach((st, si) => {
              const sCtx = `${vCtx}.stations[${si}]`;
              if (!isRecord(st)) {
                errors.push(`${sCtx} must be an object`);
                return;
              }
              assertString(errors, st, "id", sCtx);
              assertString(errors, st, "code", sCtx);
              assertString(errors, st, "label", sCtx);
              if (st.zone !== "A" && st.zone !== "B") {
                errors.push(`${sCtx}.zone must be "A" or "B"`);
              }
              if (typeof st.accent !== "string" || !HEX_COLOR_RE.test(st.accent)) {
                errors.push(`${sCtx}.accent must be a 6-digit hex colour`);
              }
            });
          }
          if (v.pendingExternalSkus !== undefined) {
            if (!Array.isArray(v.pendingExternalSkus)) {
              errors.push(`${vCtx}.pendingExternalSkus must be an array`);
            } else {
              v.pendingExternalSkus.forEach((sku, ki) => {
                const kCtx = `${vCtx}.pendingExternalSkus[${ki}]`;
                if (!isRecord(sku)) {
                  errors.push(`${kCtx} must be an object`);
                  return;
                }
                if (sku.externalUseOnly !== true) {
                  errors.push(`${kCtx}.externalUseOnly must be true`);
                }
                if (sku.cutoutPending !== true) {
                  errors.push(`${kCtx}.cutoutPending must be true`);
                }
                if (sku.complianceLabel !== "EXTERNAL USE ONLY - NOT A FOOD") {
                  errors.push(`${kCtx}.complianceLabel must equal "EXTERNAL USE ONLY - NOT A FOOD"`);
                }
              });
            }
          }
        });
      }
    }
  }

  // Also validate the referenced catalog file if it exists
  if (isRecord(cfg.catalog) && typeof cfg.catalog.sourceUrl === "string") {
    const catPath = path.resolve(rootDir, cfg.catalog.sourceUrl);
    if (fs.existsSync(catPath)) {
      const catJson = JSON.parse(fs.readFileSync(catPath, "utf8")) as CatalogProduct[];
      errors.push(...validateCatalog(catJson, `${label} -> ${cfg.catalog.sourceUrl}`, rootDir));
    }
  }

  return errors;
}
