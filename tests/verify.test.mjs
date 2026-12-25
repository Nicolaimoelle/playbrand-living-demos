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
const PBMotion = require(path.join(ROOT, "assets/motion/pb-motion.js"));

const MOTION_CSS_REL = "assets/motion/pb-motion.css";
const MOTION_JS_REL = "assets/motion/pb-motion.js";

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
  "100-ideas.html"
];

const SHARED_CODE_FILES = [
  ...REFACTORED_HTML,
  "assets/js/client-config.js",
  "assets/js/regional-drop.js",
  "assets/css/pb-industrial.css",
  MOTION_CSS_REL,
  MOTION_JS_REL,
  "assets/data/100-ideas-templates.json"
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

test("(f) Motion engine files exist, load on all 11 refactored pages, support prefers-reduced-motion & requestAnimationFrame, and stay leak-free", () => {
  const cssFull = path.join(ROOT, MOTION_CSS_REL);
  const jsFull = path.join(ROOT, MOTION_JS_REL);
  assert.equal(fs.existsSync(cssFull), true, `Missing motion CSS: ${MOTION_CSS_REL}`);
  assert.equal(fs.existsSync(jsFull), true, `Missing motion JS: ${MOTION_JS_REL}`);

  const cssTxt = fs.readFileSync(cssFull, "utf8");
  const jsTxt = fs.readFileSync(jsFull, "utf8");
  assert.ok(cssTxt.trim().length > 100, "Motion CSS must be non-empty");
  assert.ok(jsTxt.trim().length > 100, "Motion JS must be non-empty");

  // Motion CSS checks
  assert.ok(cssTxt.includes("@keyframes"), "Motion CSS must define @keyframes for cutout levitation");
  assert.ok(cssTxt.includes("prefers-reduced-motion"), "Motion CSS must contain prefers-reduced-motion media query");
  assert.ok(cssTxt.includes("::view-transition"), "Motion CSS must define View Transitions rules");

  // Motion JS checks
  assert.ok(jsTxt.includes("requestAnimationFrame"), "Motion JS must reference requestAnimationFrame");
  assert.ok(jsTxt.includes("prefers-reduced-motion"), "Motion JS must check prefers-reduced-motion");
  assert.ok(jsTxt.includes("MutationObserver"), "Motion JS must use MutationObserver for dynamic product grids");
  assert.ok(jsTxt.includes("startViewTransition"), "Motion JS must support document.startViewTransition");
  assert.ok(jsTxt.includes("translate3d"), "Motion JS must use translate3d for layered Z-depth parallax");

  // Every refactored HTML page must load both motion CSS and motion JS via relative paths
  for (const htmlRel of REFACTORED_HTML) {
    const html = fs.readFileSync(path.join(ROOT, htmlRel), "utf8");
    assert.ok(
      html.includes(`href="${MOTION_CSS_REL}"`) || html.includes(`href="./${MOTION_CSS_REL}"`),
      `${htmlRel} must load ${MOTION_CSS_REL}`
    );
    assert.ok(
      html.includes(`src="${MOTION_JS_REL}"`) || html.includes(`src="./${MOTION_JS_REL}"`),
      `${htmlRel} must load ${MOTION_JS_REL}`
    );
  }

  // Keep storefront mobile floating dock (.pb-dock) wrapping and Side Stream toggle intact
  const sfHtml = fs.readFileSync(path.join(ROOT, "storefront.html"), "utf8");
  assert.ok(sfHtml.includes('class="pb-dock"'), "storefront.html must retain .pb-dock");
  assert.ok(sfHtml.includes("flex-wrap: wrap"), "storefront.html .pb-dock mobile flex-wrap rule must remain intact");
  assert.ok(sfHtml.includes(">Side Stream<"), "storefront.html must keep Side Stream toggle visible");

  // Explicit leak and forbidden-term verification on motion files
  const emojiRe = /\p{Extended_Pictographic}/gu;
  const nutAbsenceRe = new RegExp("nut[\\s-]*free", "gi");
  const forbiddenTermRe = new RegExp("explod" + "ed", "gi");
  const poundSignRe = /\u00A3/g;
  const oneWordBrandRe = new RegExp("Play" + "Brand", "g");
  const bookRe = /book[\s-]*a[\s-]*call/gi;
  const medicalClaimsRe = /\bcortisol\b|anti-inflammatory|\bimmunity\b|\bmood\s+lift\b|\banxiety\b|\bdepression\b|\bcure\b|\bdisease\b/gi;

  for (const [rel, txt] of [[MOTION_CSS_REL, cssTxt], [MOTION_JS_REL, jsTxt]]) {
    assert.equal(txt.match(FLAGSHIP_LEAK_RE), null, `Flagship leak in ${rel}`);
    assert.equal(txt.match(emojiRe), null, `Forbidden emoji in ${rel}`);
    assert.equal(txt.match(nutAbsenceRe), null, `Forbidden allergen phrase in ${rel}`);
    assert.equal(txt.match(forbiddenTermRe), null, `Forbidden non-layered term in ${rel}`);
    assert.equal(txt.match(poundSignRe), null, `Forbidden currency symbol in ${rel}`);
    assert.equal(txt.match(oneWordBrandRe), null, `Forbidden one-word brand spelling in ${rel}`);
    assert.equal(txt.match(bookRe), null, `Forbidden call-booking phrase in ${rel}`);
    assert.equal(txt.match(medicalClaimsRe), null, `Forbidden medical claim in ${rel}`);
  }
});

test("(g) Motion engine optional config block, defaults, and reduced-motion counter jump behaviour", () => {
  // Optionality in schema validator: removing "motion" must still validate cleanly
  const sampleCfg = JSON.parse(fs.readFileSync(path.join(ROOT, "configs/example-shop.client_config.json"), "utf8"));
  delete sampleCfg.motion;
  assert.deepEqual(validateClientConfig(sampleCfg, "example-shop-without-motion", ROOT), []);

  // Sensible defaults when motion config block is absent
  const defSettings = PBMotion.configure({});
  assert.equal(defSettings.enabled, true);
  assert.ok(defSettings.levitationAmplitudePx >= 3 && defSettings.levitationAmplitudePx <= 6);
  assert.ok(defSettings.tiltMaxDeg > 0);
  assert.ok(defSettings.parallaxStrength > 0);

  // Config override block reading
  const customSettings = PBMotion.configure({
    schemaVersion: "1.0.0",
    motion: {
      enabled: true,
      levitationAmplitudePx: 5.2,
      tiltMaxDeg: 3.6,
      parallaxStrength: 0.85,
      counterDurationMs: 360
    }
  });
  assert.equal(customSettings.levitationAmplitudePx, 5.2);
  assert.equal(customSettings.tiltMaxDeg, 3.6);
  assert.equal(customSettings.parallaxStrength, 0.85);
  assert.equal(customSettings.counterDurationMs, 360);

  // Reduced-motion behaviour: counters, gauges, and view transitions jump immediately
  PBMotion.setReducedMotionForTest(true);
  try {
    assert.equal(PBMotion.prefersReducedMotion(), true);
    assert.equal(PBMotion.isMotionActive(), false);

    const mockPriceEl = { textContent: "GBP 6.99" };
    PBMotion.animateMoney(mockPriceEl, 22.99, "GBP", { from: 6.99 });
    assert.equal(mockPriceEl.textContent, "GBP 22.99");

    const mockGaugeEl = { style: { width: "10%" } };
    const mockGaugeLbl = { textContent: "10%" };
    PBMotion.animateGauge(mockGaugeEl, 85, { labelEl: mockGaugeLbl });
    assert.equal(mockGaugeEl.style.width, "85.0%");
    assert.equal(mockGaugeLbl.textContent, "85%");

    let transitioned = false;
    PBMotion.transitionView(() => { transitioned = true; });
    assert.equal(transitioned, true);
  } finally {
    PBMotion.setReducedMotionForTest(null);
    PBMotion.configure({});
  }
});

test("(h) 30-degree circular 3D product wheel primitive (preserve-3d, rotateY, translateZ, 30deg step, keyboard arrows, SKU recycling, reduced-motion fallback)", () => {
  const cssTxt = fs.readFileSync(path.join(ROOT, MOTION_CSS_REL), "utf8");
  const jsTxt = fs.readFileSync(path.join(ROOT, MOTION_JS_REL), "utf8");
  const sfHtml = fs.readFileSync(path.join(ROOT, "storefront.html"), "utf8");
  const idxHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");

  // 1. Source structure assertions for 3D CSS & JS wheel primitive
  assert.ok(cssTxt.includes("preserve-3d"), "Motion CSS must use transform-style: preserve-3d");
  assert.ok(cssTxt.includes("perspective"), "Motion CSS must define 3D perspective on .pb-wheel");
  assert.ok(jsTxt.includes("preserve-3d"), "Motion JS must configure preserve-3d ring/scene");
  assert.ok(jsTxt.includes("rotateY"), "Motion JS must place wheel items with rotateY(angle)");
  assert.ok(jsTxt.includes("translateZ"), "Motion JS must place wheel items with translateZ(radius)");
  assert.ok(jsTxt.includes("stepAngleDeg: 30"), "Motion JS must default to 30-degree step angle");
  assert.ok(jsTxt.includes("ArrowLeft") && jsTxt.includes("ArrowRight"), "Motion JS must support keyboard Left/Right arrows");
  assert.ok(jsTxt.includes("data-pb-wheel-flat"), "Motion JS must provide reduced-motion flat wheel fallback");
  assert.equal(typeof PBMotion.createWheel, "function", "PBMotion must expose createWheel");
  assert.equal(PBMotion.WHEEL_DEFAULTS.stepAngleDeg, 30, "Default wheel stepAngleDeg must be 30");
  assert.equal(PBMotion.WHEEL_DEFAULTS.slots, 12, "Default wheel slots must be 12");

  // 2. Storefront & Hub integration assertions (wheel + cross-screen horizontal layered travel + Chrono dial)
  assert.ok(sfHtml.includes("createWheel"), "storefront.html must integrate PBMotion.createWheel");
  assert.ok(sfHtml.includes('data-pb-travel="x"'), "storefront.html must include scroll-linked horizontal product travel");
  assert.ok(sfHtml.includes("animateDial"), "storefront.html must include Chrono dial sweep");
  assert.ok(idxHtml.includes("createWheel"), "index.html must integrate PBMotion.createWheel");
  assert.ok(idxHtml.includes('data-pb-travel="x"'), "index.html must include scroll-linked horizontal product travel");
  assert.equal(cssTxt.match(FLAGSHIP_LEAK_RE), null, "Motion CSS must remain free of flagship client strings");
  assert.equal(jsTxt.match(FLAGSHIP_LEAK_RE), null, "Motion JS must remain free of flagship client strings");

  // 3. Lightweight mock DOM verification of createWheel API, 30deg geometry, SKU recycling, keyboard arrows & reduced-motion fallback
  function makeMockDoc() {
    function makeEl(tag) {
      const attrs = new Map();
      const classes = new Set();
      const listeners = new Map();
      const styleMap = {};
      const el = {
        tagName: String(tag).toUpperCase(),
        ownerDocument: null,
        parentNode: null,
        children: [],
        dataset: {},
        innerHTML: "",
        textContent: "",
        clientWidth: 420,
        style: Object.assign(styleMap, {
          setProperty(k, v) { styleMap[k] = String(v); },
          removeProperty(k) { delete styleMap[k]; }
        }),
        classList: {
          add(...names) { names.forEach((n) => classes.add(n)); },
          remove(...names) { names.forEach((n) => classes.delete(n)); },
          contains(n) { return classes.has(n); }
        },
        set className(v) {
          classes.clear();
          String(v || "").split(/\s+/).filter(Boolean).forEach((n) => classes.add(n));
        },
        get className() { return Array.from(classes).join(" "); },
        hasAttribute(k) { return attrs.has(k); },
        getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
        setAttribute(k, v) { attrs.set(k, String(v)); },
        removeAttribute(k) { attrs.delete(k); },
        appendChild(child) {
          child.parentNode = el;
          el.children.push(child);
          return child;
        },
        removeChild(child) {
          const i = el.children.indexOf(child);
          if (i >= 0) el.children.splice(i, 1);
          child.parentNode = null;
          return child;
        },
        contains(target) {
          let cur = target;
          while (cur) {
            if (cur === el) return true;
            cur = cur.parentNode;
          }
          return false;
        },
        getBoundingClientRect() { return { left: 0, top: 0, width: 420, height: 320 }; },
        addEventListener(type, fn) {
          if (!listeners.has(type)) listeners.set(type, []);
          listeners.get(type).push(fn);
        },
        removeEventListener(type, fn) {
          const arr = listeners.get(type);
          if (!arr) return;
          const idx = arr.indexOf(fn);
          if (idx >= 0) arr.splice(idx, 1);
        },
        dispatchEvent(evt) {
          const arr = (listeners.get(evt.type) || []).slice();
          arr.forEach((fn) => fn(evt));
        }
      };
      return el;
    }
    const doc = {
      createElement(tag) {
        const el = makeEl(tag);
        el.ownerDocument = doc;
        return el;
      }
    };
    return doc;
  }

  const doc = makeMockDoc();
  const host = doc.createElement("div");
  const manySkus = Array.from({ length: 28 }, (_, i) => ({
    id: "sku-" + (i + 1),
    name: "Studio Piece " + (i + 1),
    price: 10 + i,
    img: "assets/example/story-f1.svg"
  }));

  let lastChanged = null;
  let lastMeta = null;
  PBMotion.setReducedMotionForTest(false);
  PBMotion.configure({});

  const wheel = PBMotion.createWheel(host, {
    items: manySkus,
    autoOrbit: false,
    onChange(item, idx, meta) {
      lastChanged = { item, idx };
      lastMeta = meta;
    }
  });

  try {
    // Verify required controller methods & accessibility attributes
    assert.equal(typeof wheel.next, "function");
    assert.equal(typeof wheel.prev, "function");
    assert.equal(typeof wheel.goTo, "function");
    assert.equal(typeof wheel.destroy, "function");
    assert.equal(typeof wheel.getActiveIndex, "function");
    assert.equal(host.getAttribute("tabindex"), "0");
    assert.equal(lastMeta.stepAngleDeg, 30);
    assert.equal(lastMeta.slots, 12);
    assert.equal(wheel.getActiveIndex(), 0);
    assert.equal(lastChanged.item.id, "sku-1");

    // Inspect 3D ring and 12 30-degree slots
    const sceneEl = host.children[0];
    const ringEl = sceneEl.children[1];
    assert.equal(ringEl.style.transformStyle, "preserve-3d");
    assert.equal(ringEl.children.length, 12);
    assert.ok(ringEl.children[0].style.transform.includes("rotateY(0.00deg) translateZ("));
    assert.ok(ringEl.children[1].style.transform.includes("rotateY(30.00deg) translateZ("));

    // Keyboard ArrowRight / ArrowLeft controls & >12 SKU window recycling
    host.dispatchEvent({ type: "keydown", key: "ArrowRight", preventDefault() {} });
    assert.equal(wheel.getActiveIndex(), 1);
    assert.equal(lastChanged.item.id, "sku-2");

    host.dispatchEvent({ type: "keydown", key: "ArrowLeft", preventDefault() {} });
    assert.equal(wheel.getActiveIndex(), 0);

    wheel.goTo(20);
    assert.equal(wheel.getActiveIndex(), 20);
    assert.equal(lastChanged.item.id, "sku-21");

    // Fewer SKUs than slots (3 SKUs across 12 slots) wraps cleanly with zero empty gaps
    wheel.setItems(manySkus.slice(0, 3));
    assert.equal(wheel.getActiveIndex(), 0);
    for (const slotBtn of ringEl.children) {
      const slotImg = slotBtn.children[0].children[0];
      assert.ok(Boolean(slotImg.src), "Every 30-degree slot must hold a valid product image even with <12 SKUs");
    }
    wheel.next();
    wheel.next();
    wheel.next();
    assert.equal(wheel.getActiveIndex(), 0);

    // Reduced-motion flat fallback disables 3D ring spin and marks data-pb-wheel-flat="true"
    PBMotion.setReducedMotionForTest(true);
    assert.equal(host.getAttribute("data-pb-wheel-flat"), "true");
    assert.equal(ringEl.style.transform, "none");
    wheel.next();
    assert.equal(wheel.getActiveIndex(), 1);
  } finally {
    wheel.destroy();
    PBMotion.setReducedMotionForTest(null);
    PBMotion.configure({});
  }
});

test("(i) UI polish regression: normal-flow wheel captions, non-clipping dock, edge masks, non-truncated titles, and neutral Local Demos wording", () => {
  const sfHtml = fs.readFileSync(path.join(ROOT, "storefront.html"), "utf8");
  const idxHtml = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const bakeryHtml = fs.readFileSync(path.join(ROOT, "bakery-master.html"), "utf8");
  const motionCss = fs.readFileSync(path.join(ROOT, MOTION_CSS_REL), "utf8");

  // 1. Normal-flow captions and price flex-shrink: 0
  const sfCaptionRule = sfHtml.match(/\.orbit-caption\s*\{[^}]*\}/);
  assert.ok(sfCaptionRule && !sfCaptionRule[0].includes("position: absolute"), "storefront .orbit-caption must be in normal document flow");
  const hubBarRule = motionCss.match(/\.pb-hub-wheel-bar\s*\{[^}]*\}/);
  assert.ok(hubBarRule && !hubBarRule[0].includes("position: absolute"), "hub .pb-hub-wheel-bar must be in normal document flow");
  assert.ok(sfHtml.includes("flex-shrink: 0"), "storefront caption price must stay flex-shrink: 0");
  assert.ok(idxHtml.includes("flex-shrink:0"), "hub caption price must stay flex-shrink: 0");

  // 2. Non-truncated mobile product titles (white-space: normal, no ellipsis on #orbName or #hubWheelName)
  assert.ok(sfHtml.includes("white-space: normal"), "storefront .orbit-caption-name must wrap cleanly without truncation");
  assert.ok(!/id="orbName"[^>]*text-overflow:\s*ellipsis/.test(sfHtml), "#orbName must not truncate with ellipsis");
  assert.ok(!/id="hubWheelName"[^>]*text-overflow:\s*ellipsis/.test(idxHtml), "#hubWheelName must not truncate with ellipsis");

  // 3. Dock never fixed over viewport content + runway edge masks present
  const dockRule = sfHtml.match(/\.pb-dock\s*\{[^}]*\}/);
  assert.ok(dockRule && !dockRule[0].includes("position: fixed"), "storefront .pb-dock must not be fixed over content");
  assert.ok(motionCss.includes(".pb-travel-viewport::before") && motionCss.includes(".pb-travel-viewport::after"), "sideways chip strips must define left/right gradient edge masks");

  // 4. Neutral client-safe Local Demos wording (no visible Lead/Leads copy on index.html or bakery-master.html)
  assert.ok(idxHtml.includes('data-filter="leads">Local Demos<'), "index.html filter pill must display Local Demos");
  assert.ok(idxHtml.includes("Top 5 Holstebro Local Demos (7500)"), "index.html section title must use Local Demos");
  assert.ok(!idxHtml.includes("Holstebro Leads"), "index.html must not display Holstebro Leads");
  assert.ok(!/Lead\s+0[1-5]/.test(idxHtml), "index.html card ranks must use Demo 01..05 instead of Lead 01..05");
  assert.ok(!bakeryHtml.includes("US leads"), "bakery-master.html must not display leads wording");
});
