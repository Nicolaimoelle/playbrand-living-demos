/**
 * Play Brand — Bulk-Venue World Venue Picker Hub
 * 100% config-driven via client_config.json (shared PBClientConfig loader).
 * Zero client-specific strings, brand names, or product paths.
 *
 * Features:
 * - Full-catalogue SKU mapping per venue world (zero artificial product cap)
 * - Scroll-linked layered depth hero (pauses on document.hidden, static under prefers-reduced-motion)
 * - Currency display switch (GBP / EUR / DKK) using config-driven ECB reference rates (EXAMPLE DATA)
 * - Explicit Zone B separation (EXTERNAL USE ONLY - NOT A FOOD) and explicit visual legend
 */

(function (globalScope) {
  "use strict";

  const EXTERNAL_USE_LABEL = "EXTERNAL USE ONLY - NOT A FOOD";

  /**
   * Compute layered parallax vertical offset for a depth plane given scroll progress [0..1].
   * Returns 0 when reducedMotion is true.
   * @param {number} scrollProgress 0..1
   * @param {number} depthFactor 0..1
   * @param {boolean} reducedMotion
   * @returns {number}
   */
  function computeScrollOffset(scrollProgress, depthFactor, reducedMotion) {
    if (reducedMotion) return 0;
    const clamped = Math.max(0, Math.min(1, Number(scrollProgress) || 0));
    const factor = Math.max(0, Math.min(1, Number(depthFactor) || 0));
    const val = Math.round((clamped - 0.5) * -44 * factor * 10) / 10;
    return val === 0 ? 0 : val;
  }

  /**
   * Map a venue world to all matching products in the full catalogue without caps.
   * @param {any} world
   * @param {any[]} catalog
   * @returns {{ foodItems: any[], zoneBItems: any[], allItems: any[] }}
   */
  function mapWorldCatalog(world, catalog) {
    const list = Array.isArray(catalog) ? catalog : [];
    const cats = new Set(Array.isArray(world && world.categories) ? world.categories : []);
    const foodItems = list.filter(function (p) {
      if (p.externalUseOnly) return false;
      return cats.size === 0 || cats.has(p.category);
    });
    const zoneBItems = world && world.includeExternalZoneB
      ? list.filter(function (p) { return p.externalUseOnly === true; })
      : [];
    return {
      foodItems: foodItems,
      zoneBItems: zoneBItems,
      allItems: foodItems.concat(zoneBItems)
    };
  }

  /**
   * Convert a base amount using config currency rates and format with ISO letter code.
   * @param {number} baseAmount
   * @param {string} targetCurrency
   * @param {Record<string, number>} rates
   * @returns {string}
   */
  function formatConvertedMoney(baseAmount, targetCurrency, rates) {
    const code = (targetCurrency || "GBP").toUpperCase();
    const rate = rates && typeof rates[code] === "number" ? rates[code] : 1;
    const converted = Number(baseAmount || 0) * rate;
    if (code === "DKK") {
      return code + " " + Math.round(converted).toLocaleString("en-GB");
    }
    return code + " " + converted.toFixed(2);
  }

  /**
   * Compute illustrative standing-order basket estimate (EXAMPLE DATA).
   * @param {any[]} items
   * @param {number} packMultiplier
   * @returns {number}
   */
  function estimateStandingBasket(items, packMultiplier) {
    if (!Array.isArray(items) || items.length === 0) return 0;
    const mult = Number(packMultiplier || 1);
    const sample = items.slice(0, Math.min(6, items.length));
    return sample.reduce(function (sum, p) {
      return sum + Number(p.price || 0) * mult;
    }, 0);
  }

  function statusMeta(status) {
    if (status === "ready") return { label: "Ready", cls: "vw-pill vw-pill--ready" };
    if (status === "advisor-review") return { label: "Advisor Review", cls: "vw-pill vw-pill--advisor" };
    return { label: "Queued", cls: "vw-pill" };
  }

  async function initVenueWorldsPage() {
    if (typeof document === "undefined" || !globalScope.PBClientConfig) return;
    const PB = globalScope.PBClientConfig;

    let config;
    let catalog;
    try {
      config = await PB.loadClientConfig();
      catalog = await PB.loadCatalog(config);
    } catch (_) {
      const titleEl = document.getElementById("vwTitle");
      if (titleEl) titleEl.textContent = "Configuration unavailable";
      return;
    }

    const vwCfg = config.venueWorlds || {};
    const worlds = Array.isArray(vwCfg.worlds) ? vwCfg.worlds : [];
    const rates = vwCfg.currencyRates || { GBP: 1.0, EUR: 1.19, DKK: 8.88 };
    const baseCurrency = (config.locale && config.locale.currency) || "GBP";

    // Hydrate headings and chrome
    document.title = (vwCfg.pageTitle || "Bulk-Venue World Picker Hub") + " · " + config.brand.shortName + " · Play Brand";
    const setText = function (id, txt) {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("vwBrandName", config.brand.shortName);
    setText("vwBrandSub", vwCfg.eyebrow || "Bulk-Venue World Picker Hub");
    setText("vwEyebrow", (vwCfg.eyebrow || "Bulk-Venue World Picker Hub") + " · " + config.dataLabel);
    setText("vwTitle", vwCfg.headline || "Every full-catalogue bulk-venue world, driven by one JSON config.");
    setText("vwLead", vwCfg.lead || "Select any hospitality, retail, wellness, or workplace venue world to inspect its full mapped catalogue, studio plate pairing, Zone B external-use separation, and illustrative pack economics.");
    setText("vwRateNote", vwCfg.rateReferenceNote || "Indicative currency display · EXAMPLE DATA");

    setText("vwStatWorlds", String(worlds.length));
    setText("vwStatSkus", String(catalog.length));
    const zoneBCount = worlds.filter(function (w) { return Boolean(w.includeExternalZoneB); }).length;
    setText("vwStatZoneB", String(zoneBCount));

    PB.renderConfigSwitcher(document.getElementById("pbConfigSwitcher"), config);
    PB.renderCommercialFooter(document.getElementById("pbCommercialFooter"), config);

    // Surface toggle
    function setSurface(mode) {
      const clean = mode === "titanium" ? "titanium" : "obsidian";
      document.body.setAttribute("data-surface", clean);
      document.querySelectorAll("[data-surface-btn]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-surface-btn") === clean ? "true" : "false");
      });
    }
    setSurface(vwCfg.defaultSurface || (config.theme && config.theme.defaultSurface) || "obsidian");
    document.querySelectorAll("[data-surface-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setSurface(btn.getAttribute("data-surface-btn"));
      });
    });

    // Currency switch
    let activeCurrency = baseCurrency;
    function setCurrency(code) {
      activeCurrency = code;
      document.querySelectorAll("[data-currency-btn]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-currency-btn") === code ? "true" : "false");
      });
      renderCards();
      renderInspector();
    }
    document.querySelectorAll("[data-currency-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setCurrency(btn.getAttribute("data-currency-btn") || "GBP");
      });
    });

    // Reduced motion support
    const motionQuery = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false, addEventListener: null };
    let manualReduced = false;
    function isReducedMotion() {
      return Boolean(manualReduced || motionQuery.matches);
    }
    function syncReducedMotion() {
      const reduced = isReducedMotion();
      document.body.setAttribute("data-reduced-motion", reduced ? "true" : "false");
      const btn = document.getElementById("vwMotionBtn");
      if (btn) {
        btn.setAttribute("aria-pressed", reduced ? "true" : "false");
        btn.textContent = reduced ? "Motion: Reduced" : "Motion: Alive";
      }
      setText("vwDepthStatus", reduced ? "REDUCED MOTION · STATIC LAYERED" : "SCROLL-LINKED LAYERED DEPTH");
      applyScrollDepth();
    }
    if (motionQuery && typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", syncReducedMotion);
    }
    const motionBtn = document.getElementById("vwMotionBtn");
    if (motionBtn) {
      motionBtn.addEventListener("click", function () {
        manualReduced = !manualReduced;
        syncReducedMotion();
      });
    }

    // Hydrate 3 layered hero depth planes from config
    const byId = new Map();
    catalog.forEach(function (p) { byId.set(p.id, p); });
    const heroIds = Array.isArray(vwCfg.heroCutoutIds) ? vwCfg.heroCutoutIds : [];
    const heroProducts = [];
    heroIds.forEach(function (id) {
      if (byId.has(id)) heroProducts.push(byId.get(id));
    });
    while (heroProducts.length < 3 && catalog.length > heroProducts.length) {
      heroProducts.push(catalog[heroProducts.length]);
    }
    const planeSpecs = [
      { id: "vwPlaneBack", label: "Z1 · REAR", product: heroProducts[2] || heroProducts[0] },
      { id: "vwPlaneMid", label: "Z2 · MID", product: heroProducts[1] || heroProducts[0] },
      { id: "vwPlaneFront", label: "Z3 · FRONT", product: heroProducts[0] }
    ];
    planeSpecs.forEach(function (spec) {
      const el = document.getElementById(spec.id);
      if (!el || !spec.product) return;
      el.innerHTML =
        '<img src="' + PB.escapeHtml(spec.product.img) + '" alt="' + PB.escapeHtml(spec.product.name) + '" />' +
        '<span class="vw-plane-tag">' + PB.escapeHtml(spec.label) + "</span>";
    });

    // Scroll-linked layered parallax (starts cleanly at 0% when scrollY === 0)
    let scrollRaf = null;
    function applyScrollDepth() {
      scrollRaf = null;
      const heroEl = document.getElementById("vwHero");
      if (!heroEl) return;
      const rect = heroEl.getBoundingClientRect();
      const scrollY = typeof window.scrollY === "number" ? window.scrollY : 0;
      const travel = Math.max(240, rect.height + 140);
      const progress = Math.max(0, Math.min(1, scrollY / travel));
      const reduced = isReducedMotion();
      heroEl.querySelectorAll("[data-depth]").forEach(function (plane) {
        const d = Number(plane.getAttribute("data-depth")) || 0;
        const offset = computeScrollOffset(progress, d, reduced);
        const isFront = plane.classList.contains("vw-plane--front");
        const baseX = isFront ? "-50%" : "0";
        plane.style.transform = reduced
          ? "translate3d(" + baseX + ", 0, 0)"
          : "translate3d(" + baseX + ", " + offset.toFixed(1) + "px, 0)";
      });
      setText("vwDepthPct", reduced ? "LAYERED STATIC" : "SCROLL DEPTH · " + Math.round(progress * 100) + "%");
    }

    function scheduleScrollDepth() {
      if (scrollRaf !== null || document.hidden) return;
      scrollRaf = window.requestAnimationFrame(applyScrollDepth);
    }
    window.addEventListener("scroll", scheduleScrollDepth, { passive: true });
    window.addEventListener("resize", scheduleScrollDepth);

    // Segment filters
    const segmentSet = [];
    worlds.forEach(function (w) {
      if (w.segment && segmentSet.indexOf(w.segment) === -1) segmentSet.push(w.segment);
    });
    let activeSegment = "ALL";
    let selectedWorldId = worlds.length ? worlds[0].id : null;

    function getFilteredWorlds() {
      if (activeSegment === "ALL") return worlds;
      if (activeSegment === "ZONE_B") {
        return worlds.filter(function (w) { return Boolean(w.includeExternalZoneB); });
      }
      return worlds.filter(function (w) { return w.segment === activeSegment; });
    }

    function pickVariedTriad(items, worldIdx) {
      if (!Array.isArray(items) || items.length <= 3) return items || [];
      const stride = Math.max(1, Math.floor(items.length / 3));
      const start = (worldIdx * 2) % items.length;
      const picked = [];
      for (let k = 0; k < 3; k++) {
        picked.push(items[(start + k * stride) % items.length]);
      }
      return picked;
    }

    function renderFilters() {
      const bar = document.getElementById("vwFilters");
      if (!bar) return;
      const opts = [{ id: "ALL", label: "All Venues (" + worlds.length + ")" }]
        .concat(segmentSet.map(function (s) { return { id: s, label: s }; }))
        .concat(zoneBCount > 0 ? [{ id: "ZONE_B", label: "Zone B External Use (" + zoneBCount + ")" }] : []);

      bar.innerHTML = "";
      opts.forEach(function (opt) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "vw-filter-btn";
        btn.setAttribute("aria-pressed", activeSegment === opt.id ? "true" : "false");
        btn.textContent = opt.label;
        btn.addEventListener("click", function () {
          activeSegment = opt.id;
          const visible = getFilteredWorlds();
          if (visible.length && !visible.some(function (w) { return w.id === selectedWorldId; })) {
            selectedWorldId = visible[0].id;
          }
          renderFilters();
          renderCards();
          renderInspector();
        });
        bar.appendChild(btn);
      });
    }

    function renderCards() {
      const grid = document.getElementById("vwGrid");
      if (!grid) return;
      const visible = getFilteredWorlds();
      grid.innerHTML = "";

      visible.forEach(function (world, worldIdx) {
        const mapped = mapWorldCatalog(world, catalog);
        const st = statusMeta(world.status);
        const sampleBasket = estimateStandingBasket(mapped.allItems, world.targetPackMultiplier || 1);
        const previewItems = pickVariedTriad(mapped.allItems, worldIdx);

        const card = document.createElement("button");
        card.type = "button";
        card.className = "vw-card";
        card.setAttribute("aria-pressed", world.id === selectedWorldId ? "true" : "false");

        const cutoutHtml = previewItems.map(function (p) {
          return '<img src="' + PB.escapeHtml(p.img) + '" alt="' + PB.escapeHtml(p.name) + '" loading="lazy" />';
        }).join("");

        const zoneBPill = world.includeExternalZoneB
          ? '<span class="vw-pill vw-pill--zoneb">Zone B · External Use</span>'
          : "";

        card.innerHTML =
          '<div class="vw-card-top">' +
          '<span class="vw-world-id">' + PB.escapeHtml(world.id) + "</span>" +
          '<div><span class="' + st.cls + '">' + PB.escapeHtml(st.label) + "</span> " + zoneBPill + "</div>" +
          "</div>" +
          '<div class="vw-card-cutouts">' + cutoutHtml + "</div>" +
          '<h2 class="vw-card-title">' + PB.escapeHtml(world.name) + "</h2>" +
          '<p class="vw-card-desc">' + PB.escapeHtml(world.summary) + "</p>" +
          '<div class="vw-card-meta">' +
          "<span>" + mapped.allItems.length + " SKUs · " + PB.escapeHtml(world.recommendedPlate || "Studio Plate") + "</span>" +
          '<span class="pb-num">' + PB.escapeHtml(formatConvertedMoney(sampleBasket, activeCurrency, rates)) + " · EXAMPLE DATA</span>" +
          "</div>";

        card.addEventListener("click", function () {
          selectedWorldId = world.id;
          renderCards();
          renderInspector();
        });

        grid.appendChild(card);
      });
    }

    function renderInspector() {
      const world = worlds.find(function (w) { return w.id === selectedWorldId; }) || worlds[0];
      if (!world) return;
      const mapped = mapWorldCatalog(world, catalog);
      const st = statusMeta(world.status);
      const sampleBasket = estimateStandingBasket(mapped.allItems, world.targetPackMultiplier || 1);

      setText("vwInspId", world.id + " · " + world.segment);
      setText("vwInspTitle", world.name);
      setText("vwInspSummary", world.summary);
      setText("vwInspSkus", mapped.allItems.length + " SKUs (Full Catalogue)");
      setText("vwInspBasket", formatConvertedMoney(sampleBasket, activeCurrency, rates));
      setText("vwInspMargin", Number(world.indicativeMarginPct || 65).toFixed(1) + "% · EXAMPLE DATA");
      setText("vwInspPlate", (world.recommendedPlate || "Studio Plate") + " · " + (world.cadence || "Standing order"));

      const stEl = document.getElementById("vwInspStatus");
      if (stEl) {
        stEl.className = st.cls;
        stEl.textContent = st.label;
      }

      const zoneBBox = document.getElementById("vwZoneBBox");
      if (zoneBBox) {
        const hasZoneB = Boolean(world.includeExternalZoneB);
        zoneBBox.classList.toggle("visible", hasZoneB);
        zoneBBox.textContent = hasZoneB
          ? "ZONE B SEPARATION ACTIVE: External-use cosmetic, bath, or home-care SKUs in this world are isolated from food items and labelled " + EXTERNAL_USE_LABEL + "."
          : "";
      }

      setText("vwSkuListCount", mapped.allItems.length + " mapped SKUs");
      const skuList = document.getElementById("vwSkuList");
      if (skuList) {
        skuList.innerHTML = mapped.allItems.map(function (p) {
          const extTag = p.externalUseOnly ? " · " + EXTERNAL_USE_LABEL : "";
          const unitVal = formatConvertedMoney(Number(p.price || 0) * Number(world.targetPackMultiplier || 1), activeCurrency, rates);
          return (
            '<div class="vw-sku-row">' +
            '<img src="' + PB.escapeHtml(p.img) + '" alt="' + PB.escapeHtml(p.name) + '" loading="lazy" />' +
            '<div><div class="vw-sku-row-name">' + PB.escapeHtml(p.name) + '</div><div class="vw-sku-row-cat">' + PB.escapeHtml(p.category + extTag) + "</div></div>" +
            '<span class="pb-num">' + PB.escapeHtml(unitVal) + "</span>" +
            "</div>"
          );
        }).join("");
      }

      const flagsEl = document.getElementById("vwFlags");
      if (flagsEl) {
        const flags = Array.isArray(world.complianceFlags) ? world.complianceFlags : [];
        flagsEl.innerHTML = flags.map(function (f) {
          return "<li>" + PB.escapeHtml(f) + "</li>";
        }).join("");
      }

      const previewLink = document.getElementById("vwPreviewBtn");
      if (previewLink) {
        previewLink.setAttribute("href", PB.withActiveConfig(world.previewHref || "storefront.html"));
      }
      const orbitLink = document.getElementById("vwOrbitBtn");
      if (orbitLink) {
        orbitLink.setAttribute("href", PB.withActiveConfig("orbit.html"));
      }
    }

    syncReducedMotion();
    renderFilters();
    setCurrency(baseCurrency);
    applyScrollDepth();
  }

  const exported = {
    EXTERNAL_USE_LABEL: EXTERNAL_USE_LABEL,
    computeScrollOffset: computeScrollOffset,
    mapWorldCatalog: mapWorldCatalog,
    formatConvertedMoney: formatConvertedMoney,
    estimateStandingBasket: estimateStandingBasket,
    initVenueWorldsPage: initVenueWorldsPage
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  if (globalScope) {
    globalScope.PBVenueWorlds = exported;
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initVenueWorldsPage);
    } else {
      initVenueWorldsPage();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
