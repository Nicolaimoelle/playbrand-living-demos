import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createRequire } from "node:module";
import { validateClientConfig, validateCatalog } from "../scripts/schema-validator.mts";

const require = createRequire(import.meta.url);
const ROOT = process.cwd();
const PB = require(path.join(ROOT, "assets/js/client-config.js"));

const REFACTORED_HTML = [
  "index.html",
  "storefront.html",
  "scroll-story.html",
  "seasons.html",
  "orbit.html",
  "stream.html",
  "fireworks.html",
  "gb.html",
  "alchemist.html",
  "studio-3d-stage.html",
  "100-ideas.html",
  "venue-worlds.html"
];

const SHARED_CODE_FILES = [
  ...REFACTORED_HTML,
  "assets/js/client-config.js",
  "assets/js/regional-drop.js",
  "assets/js/venue-worlds.js",
  "assets/css/pb-industrial.css",
  "assets/css/venue-worlds.css",
  "assets/data/100-ideas-templates.json",
  "docs/CLIENT_CONFIG_SCHEMA.md"
];

const CONFIG_FILES = [
  "client_config.json",
  "configs/natures-root.client_config.json",
  "configs/example-shop.client_config.json"
];

const FLAGSHIP_LEAK_RE = /nature['’]?s\s*root|naturesroot|gomush|assets\/nr\/|nr-catalog-60\.json|shilajit|ashwagandha|lion['’]?s\s*mane|reishi|cordyceps|organic\s+cacao|organic\s+matcha/gi;

test("(a) Schema validation for all client configs and catalogues", () => {
  for (const rel of CONFIG_FILES) {
    const raw = JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
    const errs = validateClientConfig(raw, rel, ROOT);
    assert.deepEqual(errs, [], `${rel} schema validation failed:\n${errs.join("\n")}`);
  }

  const nrCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/nr-catalog-60.json"), "utf8"));
  assert.deepEqual(validateCatalog(nrCatalog, "assets/nr-catalog-60.json", ROOT), []);

  const exCatalog = JSON.parse(fs.readFileSync(path.join(ROOT, "configs/example-shop-catalog.json"), "utf8"));
  assert.deepEqual(validateCatalog(exCatalog, "configs/example-shop-catalog.json", ROOT), []);

  const hasExternalUseFlag = exCatalog.some((p) => p.externalUseOnly === true);
  assert.equal(hasExternalUseFlag, true, "example-shop catalogue must include externalUseOnly: true items");
});

test("(b) Zero flagship client strings in shared HTML, JS, CSS, and data templates", () => {
  for (const rel of SHARED_CODE_FILES) {
    const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const hits = txt.match(FLAGSHIP_LEAK_RE);
    assert.equal(hits, null, `Flagship client leak in shared file ${rel}: ${JSON.stringify(hits)}`);
  }
});

test("(b2) Physical swap of client_config.json to example-shop & simulated hydration leaves zero flagship leaks", () => {
  // Verify query parameter switching
  assert.equal(PB.resolveConfigUrl(""), "./client_config.json");
  assert.equal(PB.resolveConfigUrl("?config=example-shop"), "./configs/example-shop.client_config.json");
  assert.equal(PB.resolveConfigUrl("?config=natures-root"), "./configs/natures-root.client_config.json");
  assert.equal(PB.withActiveConfig("orbit.html", "?config=example-shop"), "orbit.html?config=example-shop");
  assert.equal(PB.formatMoney(12.99, "GBP"), "GBP 12.99");
  assert.equal(PB.formatMoney(349, "DKK"), "DKK 349");

  // Physical swap simulation in temp directory
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "pb-swap-"));
  try {
    const exampleSrc = path.join(ROOT, "configs/example-shop.client_config.json");
    const swappedCfgPath = path.join(tmpDir, "client_config.json");
    fs.copyFileSync(exampleSrc, swappedCfgPath);

    const swappedText = fs.readFileSync(swappedCfgPath, "utf8");
    assert.equal(swappedText.match(FLAGSHIP_LEAK_RE), null, "Swapped client_config.json leaked flagship strings");

    const swappedCfg = JSON.parse(swappedText);
    const exCat = JSON.parse(fs.readFileSync(path.join(ROOT, swappedCfg.catalog.sourceUrl), "utf8"));
    assert.equal(JSON.stringify(exCat).match(FLAGSHIP_LEAK_RE), null, "Example catalog leaked flagship strings");

    // Simulate hydrating 100-ideas templates under swapped example-shop config
    const templates = JSON.parse(fs.readFileSync(path.join(ROOT, "assets/data/100-ideas-templates.json"), "utf8"));
    const hydratedIdeas = templates.map((t) => ({
      title: PB.interpolateTokens(t.title, swappedCfg.ideas100.tokens),
      look: PB.interpolateTokens(t.look, swappedCfg.ideas100.tokens),
      b1: PB.interpolateTokens(t.b1, swappedCfg.ideas100.tokens),
      b2: PB.interpolateTokens(t.b2, swappedCfg.ideas100.tokens),
      b3: PB.interpolateTokens(t.b3, swappedCfg.ideas100.tokens),
      value: PB.interpolateTokens(t.value, swappedCfg.ideas100.tokens)
    }));
    const hydratedDump = JSON.stringify(hydratedIdeas);
    assert.equal(hydratedDump.match(FLAGSHIP_LEAK_RE), null, "Hydrated 100-ideas under example-shop leaked flagship strings");
    assert.equal(hydratedDump.includes("{{BRAND}}"), false, "Unresolved {{BRAND}} token in hydrated 100-ideas");
    assert.equal(hydratedDump.includes("Alder & Loom Studio"), true, "Expected example-shop brand in hydrated output");

    // Simulate rendering commercial footer & external-use badge under swapped config
    const mockEl = { innerHTML: "" };
    PB.renderCommercialFooter(mockEl, swappedCfg);
    assert.equal(mockEl.innerHTML.match(FLAGSHIP_LEAK_RE), null, "Rendered commercial footer leaked flagship strings");
    assert.ok(mockEl.innerHTML.includes("PROPOSED, requires UK solicitor review"));
    assert.ok(mockEl.innerHTML.includes("EXAMPLE DATA"));
    assert.ok(PB.externalUseBadgeHtml({ externalUseOnly: true }).includes("External use only"));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("(c) Zero book-a-call buttons or links anywhere in refactored pages and configs", () => {
  const bookRe = /book[\s-]*a[\s-]*call/gi;
  for (const rel of [...SHARED_CODE_FILES, ...CONFIG_FILES]) {
    const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.equal(txt.match(bookRe), null, `Found forbidden book-a-call reference in ${rel}`);
  }
});

test("(d) EXAMPLE DATA and PROPOSED, requires UK solicitor review markers appear where required", () => {
  for (const rel of CONFIG_FILES) {
    const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.ok(txt.includes("EXAMPLE DATA"), `${rel} missing EXAMPLE DATA marker`);
    assert.ok(txt.includes("PROPOSED, requires UK solicitor review"), `${rel} missing UK solicitor review marker`);
  }
  const indexHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  assert.ok(indexHtml.includes("EXAMPLE DATA"), "index.html missing EXAMPLE DATA marker");
  assert.ok(indexHtml.includes("PROPOSED, requires UK solicitor review"), "index.html missing UK solicitor review marker");
  assert.ok(indexHtml.includes("renderCommercialFooter"), "index.html must mount commercial offer footer");

  const sfHtml = fs.readFileSync(path.join(ROOT, "storefront.html"), "utf8");
  assert.ok(sfHtml.includes("EXAMPLE DATA"), "storefront.html missing EXAMPLE DATA marker");
  assert.ok(sfHtml.includes("renderCommercialFooter"), "storefront.html must mount commercial offer footer");
});

test("(e) Strict UK compliance, zero emoji, zero nut-free, zero exploded, zero pound symbol, zero PlayBrand, zero serif clutter", () => {
  const allChecked = [
    ...SHARED_CODE_FILES,
    ...CONFIG_FILES,
    "assets/nr-catalog-60.json",
    "configs/example-shop-catalog.json"
  ];

  const emojiRe = /\p{Extended_Pictographic}/gu;
  const nutFreeRe = /nut[\s-]*free/gi;
  const explodedRe = /exploded/gi;
  const poundRe = /£/g;
  const playBrandOneWordRe = /PlayBrand/g;
  const serifClutterRe = /Cormorant\s+Garamond|Newsreader/gi;
  const medicalClaimsRe = /\bcortisol\b|anti-inflammatory|\bimmunity\b|\bmood\s+lift\b|\banxiety\b|\bdepression\b|\bcure\b|\bdisease\b/gi;

  for (const rel of allChecked) {
    const txt = fs.readFileSync(path.join(ROOT, rel), "utf8");
    assert.equal(txt.match(emojiRe), null, `Emoji found in ${rel}: ${JSON.stringify(txt.match(emojiRe))}`);
    assert.equal(txt.match(nutFreeRe), null, `Forbidden nut-free claim found in ${rel}`);
    assert.equal(txt.match(explodedRe), null, `Forbidden "exploded" term found in ${rel}`);
    assert.equal(txt.match(poundRe), null, `Forbidden £ currency symbol found in ${rel}`);
    assert.equal(txt.match(playBrandOneWordRe), null, `Forbidden one-word "PlayBrand" found in ${rel}`);
    assert.equal(txt.match(serifClutterRe), null, `Forbidden serif font clutter found in ${rel}`);
    assert.equal(txt.match(medicalClaimsRe), null, `Medical/health claim found in ${rel}: ${JSON.stringify(txt.match(medicalClaimsRe))}`);
  }
});

test("(f) Bulk-Venue World picker hub scroll depth, full-catalogue mapping, currency conversion, and Zone B compliance", () => {
  const VW = require(path.join(ROOT, "assets/js/venue-worlds.js"));
  assert.equal(VW.EXTERNAL_USE_LABEL, "EXTERNAL USE ONLY - NOT A FOOD");

  // Scroll-linked layered depth math & reduced-motion clamp
  assert.equal(VW.computeScrollOffset(0.5, 0.86, false), 0);
  assert.ok(VW.computeScrollOffset(1.0, 0.86, false) < VW.computeScrollOffset(0.0, 0.86, false));
  assert.equal(VW.computeScrollOffset(1.0, 0.86, true), 0);
  assert.equal(VW.computeScrollOffset(0.0, 0.52, true), 0);

  // Full-catalogue mapping with zero arbitrary cap on both default and example-shop configs
  const nrCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "configs/natures-root.client_config.json"), "utf8"));
  const nrCat = JSON.parse(fs.readFileSync(path.join(ROOT, nrCfg.catalog.sourceUrl), "utf8"));
  assert.equal(nrCfg.venueWorlds.worlds.length, 10, "Default config must expose all 10 Bulk-Venue Worlds");
  const hotelMap = VW.mapWorldCatalog(nrCfg.venueWorlds.worlds[0], nrCat);
  assert.ok(hotelMap.foodItems.length >= 25, `Expected full-catalogue mapping (>=25 SKUs), got ${hotelMap.foodItems.length}`);
  assert.equal(hotelMap.zoneBItems.length, 0);

  const exCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "configs/example-shop.client_config.json"), "utf8"));
  const exCat = JSON.parse(fs.readFileSync(path.join(ROOT, exCfg.catalog.sourceUrl), "utf8"));
  const spaWorld = exCfg.venueWorlds.worlds.find((w) => w.includeExternalZoneB === true);
  assert.ok(spaWorld, "example-shop must include a Zone B external-use venue world");
  const spaMap = VW.mapWorldCatalog(spaWorld, exCat);
  assert.ok(spaMap.zoneBItems.length > 0, "Zone B venue world must map externalUseOnly items");

  // Currency letter formatting without symbols
  assert.equal(VW.formatConvertedMoney(100, "GBP", { GBP: 1, EUR: 1.19, DKK: 8.88 }), "GBP 100.00");
  assert.equal(VW.formatConvertedMoney(100, "EUR", { GBP: 1, EUR: 1.19, DKK: 8.88 }), "EUR 119.00");
  assert.equal(VW.formatConvertedMoney(100, "DKK", { GBP: 1, EUR: 1.19, DKK: 8.88 }), "DKK 888");

  // HTML & CSS compliance hooks
  const vwHtml = fs.readFileSync(path.join(ROOT, "venue-worlds.html"), "utf8");
  const vwCss = fs.readFileSync(path.join(ROOT, "assets/css/venue-worlds.css"), "utf8");
  assert.ok(vwCss.includes("prefers-reduced-motion: reduce"), "venue-worlds.css must honour prefers-reduced-motion: reduce");
  assert.ok(vwHtml.includes("EXTERNAL USE ONLY - NOT A FOOD"), "venue-worlds.html must display Zone B legend label");
  assert.ok(vwHtml.includes("EXAMPLE DATA"), "venue-worlds.html must display EXAMPLE DATA marker");
  assert.ok(vwHtml.includes("PROPOSED, requires UK solicitor review"), "venue-worlds.html must display UK solicitor review marker");
  assert.ok(vwHtml.includes("Explicit Visual, Status &amp; Compliance Legend"), "venue-worlds.html must include explicit legend");
});

