/**
 * Play Brand — Layered 30-Degree Circular 3D Product Wheel
 * 100% config-driven via client_config.json (shared PBClientConfig loader).
 * Zero client-specific strings, brand names, or product paths.
 *
 * Geometry: 12 circular slots at 30-degree steps (360 / 12 = 30 deg).
 * Front-to-back layered Z-sort is computed continuously from cos(angle).
 * Honours prefers-reduced-motion: reduce and manual reduced-motion toggle.
 */

(function (globalScope) {
  "use strict";

  const SLOT_COUNT = 12;
  const STEP_DEGREES = 30;
  const EXTERNAL_USE_LABEL = "EXTERNAL USE ONLY - NOT A FOOD";

  /**
   * Normalise an angle in degrees into [-180, 180).
   * @param {number} deg
   * @returns {number}
   */
  function normaliseAngle(deg) {
    let a = ((Number(deg) || 0) + 180) % 360;
    if (a < 0) a += 360;
    return a - 180;
  }

  /**
   * Snap an arbitrary rotation angle to the nearest 30-degree step.
   * @param {number} deg
   * @returns {number}
   */
  function snapToStep(deg) {
    return Math.round((Number(deg) || 0) / STEP_DEGREES) * STEP_DEGREES;
  }

  /**
   * Compute shortest angular delta from currentDeg to targetDeg.
   * @param {number} currentDeg
   * @param {number} targetDeg
   * @returns {number}
   */
  function shortestDelta(currentDeg, targetDeg) {
    return normaliseAngle(targetDeg - currentDeg);
  }

  /**
   * Compute layered 3D circular pose and front-to-back Z-index for a slot.
   * @param {number} slotIndex 0..11
   * @param {number} rotationDeg continuous wheel rotation in degrees
   * @param {{ radiusX?: number, radiusY?: number }} [geometry]
   */
  function computeSlotPose(slotIndex, rotationDeg, geometry) {
    const rx = (geometry && geometry.radiusX) || 265;
    const ry = (geometry && geometry.radiusY) || 94;
    const relDeg = normaliseAngle(slotIndex * STEP_DEGREES - rotationDeg);
    const rad = (relDeg * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);
    const depth = (cosA + 1) / 2; // 1.0 at front (0 deg), 0.0 at back (180 deg)

    const x = rx * sinA;
    const y = -ry * (1 - cosA) * 0.48;
    const scale = 0.54 + 0.54 * Math.pow(depth, 0.92);
    const opacity = 0.34 + 0.66 * Math.pow(depth, 0.85);
    const brightness = 0.72 + 0.28 * depth;
    const zIndex = 10 + Math.round(depth * 1000);
    const isFront = Math.abs(relDeg) < STEP_DEGREES / 2;

    return {
      slotIndex: slotIndex,
      relDeg: relDeg,
      depth: depth,
      x: x,
      y: y,
      scale: scale,
      opacity: opacity,
      brightness: brightness,
      zIndex: zIndex,
      isFront: isFront
    };
  }

  /**
   * Build a 12-slot circular wheel array from any non-empty item list.
   * @param {any[]} items
   * @returns {any[]}
   */
  function buildWheelSlots(items) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const out = [];
    for (let i = 0; i < SLOT_COUNT; i++) {
      out.push(items[i % items.length]);
    }
    return out;
  }

  /**
   * Compute modelled EXAMPLE DATA indicative margin percentage from pack multiplier.
   * Purely deterministic illustrative calculation clamped to [52, 86].
   * @param {number} basePrice
   * @param {number} multiplier
   * @param {number} baseMarginPct
   * @returns {number}
   */
  function computeExampleMargin(basePrice, multiplier, baseMarginPct) {
    const base = typeof baseMarginPct === "number" ? baseMarginPct : 64;
    const bump = Math.min(18, Math.max(0, (Number(multiplier || 1) - 1) * 5.2));
    const priceLift = Math.min(4, Math.max(0, (Number(basePrice || 0) - 12) * 0.12));
    return Math.round((Math.min(86, Math.max(52, base + bump + priceLift))) * 10) / 10;
  }

  /**
   * Build exact SVG ticks for the 72-tick metallic turntable floor.
   * @param {SVGSVGElement | null} svg
   */
  function populateTurntableTicks(svg) {
    if (!svg) return;
    const ns = "http://www.w3.org/2000/svg";
    const g = svg.querySelector("#w30TicksGroup");
    if (!g) return;
    g.innerHTML = "";
    const cx = 360;
    const cy = 120;
    const rxOuter = 316;
    const ryOuter = 98;
    for (let deg = 0; deg < 360; deg += 5) {
      const major = deg % STEP_DEGREES === 0;
      const rad = (deg * Math.PI) / 180;
      const innerScale = major ? 0.91 : 0.955;
      const x1 = cx + rxOuter * Math.sin(rad);
      const y1 = cy + ryOuter * Math.cos(rad);
      const x2 = cx + rxOuter * innerScale * Math.sin(rad);
      const y2 = cy + ryOuter * innerScale * Math.cos(rad);
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", x1.toFixed(1));
      line.setAttribute("y1", y1.toFixed(1));
      line.setAttribute("x2", x2.toFixed(1));
      line.setAttribute("y2", y2.toFixed(1));
      line.setAttribute("class", major ? "w30-tick-major" : "w30-tick-minor");
      g.appendChild(line);
    }
  }

  /**
   * Boot the interactive 30-degree product wheel page in the browser.
   */
  async function initWheelPage() {
    if (typeof document === "undefined" || !globalScope.PBClientConfig) return;
    const PB = globalScope.PBClientConfig;

    let config;
    let catalog;
    try {
      config = await PB.loadClientConfig();
      catalog = await PB.loadCatalog(config);
    } catch (err) {
      const titleEl = document.getElementById("w30Title");
      if (titleEl) titleEl.textContent = "Configuration unavailable";
      return;
    }

    const wheelCfg = config.wheel30 || {};
    const currency = (config.locale && config.locale.currency) || "GBP";
    const packSizes = (config.catalog && config.catalog.packSizes) || [
      { label: "Standard", multiplier: 1.0 }
    ];

    // Hydrate headings, brand, switcher, and commercial footer
    document.title = (wheelCfg.pageTitle || "Layered 30-Degree Circular 3D Product Wheel") + " · " + config.brand.shortName + " · Play Brand";
    const setText = function (id, txt) {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText("w30BrandName", config.brand.shortName);
    setText("w30BrandSub", wheelCfg.eyebrow || "Layered 30-Degree Circular 3D Product Wheel");
    setText("w30Eyebrow", (wheelCfg.eyebrow || "Layered 30-Degree Circular 3D Product Wheel") + " · " + config.dataLabel);
    setText("w30Title", wheelCfg.headline || "Layered 30-degree circular product wheel.");
    setText("w30Lead", wheelCfg.lead || "Drag, click, or use the arrow keys to step across 12 circular positions spaced at 30 degrees with continuous front-to-back layered depth sorting.");
    setText("w30StageHint", wheelCfg.stageHint || "Drag horizontally, click any product, or press Left / Right arrows to step 30 degrees.");

    PB.renderConfigSwitcher(document.getElementById("pbConfigSwitcher"), config);
    PB.renderCommercialFooter(document.getElementById("pbCommercialFooter"), config);

    // Surface mode setup (obsidian or titanium)
    const initialSurface = wheelCfg.defaultSurface || (config.theme && config.theme.defaultSurface) || "obsidian";
    function setSurface(mode) {
      const clean = mode === "titanium" ? "titanium" : "obsidian";
      document.body.setAttribute("data-surface", clean);
      document.querySelectorAll("[data-surface-btn]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.getAttribute("data-surface-btn") === clean ? "true" : "false");
      });
    }
    setSurface(initialSurface);
    document.querySelectorAll("[data-surface-btn]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setSurface(btn.getAttribute("data-surface-btn"));
      });
    });

    // Reduced motion setup (honours OS prefers-reduced-motion AND manual toggle)
    const motionQuery = typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : { matches: false, addEventListener: null };
    let manualReduced = false;
    function isReducedMotion() {
      return Boolean(manualReduced || motionQuery.matches);
    }
    function syncReducedMotionAttr() {
      const reduced = isReducedMotion();
      document.body.setAttribute("data-reduced-motion", reduced ? "true" : "false");
      const btn = document.getElementById("w30MotionBtn");
      if (btn) {
        btn.setAttribute("aria-pressed", reduced ? "true" : "false");
        btn.textContent = reduced ? "Motion: Reduced" : "Motion: Alive";
      }
      const hudMotion = document.getElementById("w30HudMotion");
      if (hudMotion) {
        hudMotion.textContent = reduced ? "REDUCED MOTION · STEPPED" : "60FPS LAYERED DEPTH";
      }
    }
    syncReducedMotionAttr();
    if (motionQuery && typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", syncReducedMotionAttr);
    }
    const motionBtn = document.getElementById("w30MotionBtn");
    if (motionBtn) {
      motionBtn.addEventListener("click", function () {
        manualReduced = !manualReduced;
        if (isReducedMotion()) {
          targetDeg = snapToStep(currentDeg);
          currentDeg = targetDeg;
          velocity = 0;
          renderWheelFrame();
        }
        syncReducedMotionAttr();
      });
    }

    // Build ring pools strictly from config + catalogue
    const featuredIds = Array.isArray(wheelCfg.featuredIds) ? wheelCfg.featuredIds : [];
    const byId = new Map();
    catalog.forEach(function (p) { byId.set(p.id, p); });

    const featuredItems = [];
    featuredIds.forEach(function (id) {
      if (byId.has(id)) featuredItems.push(byId.get(id));
    });
    const foodCatalog = catalog.filter(function (p) { return !p.externalUseOnly; });
    const defaultRingSource = featuredItems.length >= 4 ? featuredItems : (foodCatalog.length ? foodCatalog : catalog);

    const configZoneB = Array.isArray(wheelCfg.zoneBItems) ? wheelCfg.zoneBItems : [];
    const catalogZoneB = catalog.filter(function (p) { return p.externalUseOnly === true; });
    const zoneBItems = configZoneB.length > 0 ? configZoneB : catalogZoneB;

    // Build filter definitions
    const filters = [
      { id: "featured", label: wheelCfg.featuredLabel || "Featured 12", items: defaultRingSource, isZoneB: false }
    ];
    const catsOrder = (config.catalog && config.catalog.categoriesOrder) || [];
    catsOrder.forEach(function (cat) {
      if (cat === "All") return;
      const subset = foodCatalog.filter(function (p) { return p.category === cat; });
      if (subset.length > 0) {
        filters.push({ id: "cat:" + cat, label: cat, items: subset, isZoneB: false });
      }
    });
    if (zoneBItems.length > 0) {
      filters.push({
        id: "zone-b",
        label: wheelCfg.zoneBLabel || "Zone B · External Use",
        items: zoneBItems,
        isZoneB: true
      });
    }

    // State
    let activeFilter = filters[0];
    let ringSlots = buildWheelSlots(activeFilter.items);
    let currentDeg = 0;
    let targetDeg = 0;
    let velocity = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragLastX = 0;
    let dragStartDeg = 0;
    let dragMoved = false;
    let activePackIdx = Math.min(1, packSizes.length - 1);
    let activeSlotIdx = 0;
    let rafId = null;
    const basket = [];

    const stageViewport = document.getElementById("w30StageViewport");
    const slotsLayer = document.getElementById("w30SlotsLayer");
    const dotsContainer = document.getElementById("w30DegreeDots");
    const filtersContainer = document.getElementById("w30RingFilters");
    const packRow = document.getElementById("w30PackRow");
    const zoneBanner = document.getElementById("w30ZoneBanner");

    populateTurntableTicks(document.getElementById("w30TurntableSvg"));

    function getStageGeometry() {
      const w = stageViewport ? stageViewport.clientWidth : 680;
      const isCompact = w < 540;
      return {
        radiusX: isCompact ? Math.max(96, Math.min(112, w * 0.29)) : Math.min(272, w * 0.36),
        radiusY: isCompact ? 56 : 92
      };
    }

    // Render filter pills
    function renderFilters() {
      if (!filtersContainer) return;
      filtersContainer.innerHTML = "";
      filters.forEach(function (flt) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "w30-filter-pill" + (flt.isZoneB ? " w30-filter-pill--zoneb" : "");
        btn.setAttribute("aria-pressed", flt.id === activeFilter.id ? "true" : "false");
        btn.textContent = flt.label;
        btn.addEventListener("click", function () {
          activeFilter = flt;
          ringSlots = buildWheelSlots(activeFilter.items);
          currentDeg = 0;
          targetDeg = 0;
          velocity = 0;
          activeSlotIdx = 0;
          renderFilters();
          rebuildSlotNodes();
          renderWheelFrame();
          updateInspector();
        });
        filtersContainer.appendChild(btn);
      });
    }

    // Render pack size pills
    function renderPackSizes() {
      if (!packRow) return;
      packRow.innerHTML = "";
      packSizes.forEach(function (pack, idx) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "w30-pack-btn";
        btn.setAttribute("aria-pressed", idx === activePackIdx ? "true" : "false");
        btn.textContent = pack.label;
        btn.addEventListener("click", function () {
          activePackIdx = idx;
          renderPackSizes();
          updateInspector();
        });
        packRow.appendChild(btn);
      });
    }

    // Render 12 degree dots
    function renderDots() {
      if (!dotsContainer) return;
      dotsContainer.innerHTML = "";
      for (let i = 0; i < SLOT_COUNT; i++) {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "w30-dot";
        dot.setAttribute("aria-label", "Rotate to slot " + (i + 1) + " (" + (i * STEP_DEGREES) + " degrees)");
        dot.setAttribute("aria-selected", i === activeSlotIdx ? "true" : "false");
        dot.addEventListener("click", function () {
          rotateToSlot(i);
        });
        dotsContainer.appendChild(dot);
      }
    }

    let slotEls = [];
    function rebuildSlotNodes() {
      if (!slotsLayer) return;
      slotsLayer.innerHTML = "";
      slotEls = ringSlots.map(function (product, idx) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "w30-slot";
        btn.setAttribute("data-slot-index", String(idx));
        btn.setAttribute("aria-label", product.name + " at " + (idx * STEP_DEGREES) + " degrees");

        const fig = document.createElement("span");
        fig.className = "w30-slot-figure";

        const img = document.createElement("img");
        img.className = "w30-slot-img";
        img.src = product.img;
        img.alt = product.name;
        img.loading = idx < 4 || idx > 9 ? "eager" : "lazy";
        img.draggable = false;

        const shadow = document.createElement("span");
        shadow.className = "w30-slot-shadow";
        shadow.setAttribute("aria-hidden", "true");

        const tag = document.createElement("span");
        tag.className = "w30-slot-tag" + (product.externalUseOnly ? " is-ext" : "");
        tag.textContent = EXTERNAL_USE_LABEL;

        fig.appendChild(shadow);
        fig.appendChild(img);
        fig.appendChild(tag);
        btn.appendChild(fig);

        btn.addEventListener("click", function () {
          if (dragMoved) return;
          rotateToSlot(idx);
        });

        slotsLayer.appendChild(btn);
        return btn;
      });
    }

    function getFrontSlotIndex(deg) {
      let step = Math.round(deg / STEP_DEGREES) % SLOT_COUNT;
      if (step < 0) step += SLOT_COUNT;
      return step;
    }

    function updateInspector() {
      const product = ringSlots[activeSlotIdx];
      if (!product) return;

      const pack = packSizes[activePackIdx] || { label: "Standard", multiplier: 1 };
      const finalPrice = Number(product.price || 0) * Number(pack.multiplier || 1);
      const formattedPrice = PB.formatMoney(finalPrice, currency);
      const baseMargin = typeof wheelCfg.baseMarginPct === "number" ? wheelCfg.baseMarginPct : 64;
      const marginPct = computeExampleMargin(product.price, pack.multiplier, baseMargin);

      setText("w30CatPill", product.category || "Catalogue");
      setText("w30SkuName", product.name);
      setText("w30SkuNote", product.note || "");
      setText("w30SkuOrigin", product.origin || config.dataLabel);
      setText("w30PriceValue", formattedPrice);
      setText("w30PriceSub", pack.label + " pack · " + config.dataLabel);

      // Update external-use alerts
      const extAlert = document.getElementById("w30ExtAlert");
      if (extAlert) {
        extAlert.textContent = EXTERNAL_USE_LABEL;
        extAlert.classList.toggle("visible", Boolean(product.externalUseOnly));
      }
      if (zoneBanner) {
        zoneBanner.classList.toggle("visible", Boolean(activeFilter.isZoneB || product.externalUseOnly));
      }

      // Chrono margin dial (outer arc + perimeter marker never overlap centre text)
      setText("w30ChronoVal", marginPct.toFixed(1) + "%");
      const arc = document.getElementById("w30ChronoArc");
      const marker = document.getElementById("w30ChronoMarker");
      const r = 39;
      const circumference = 2 * Math.PI * r;
      if (arc) {
        arc.style.strokeDasharray = circumference.toFixed(2);
        const offset = circumference * (1 - marginPct / 100);
        arc.style.strokeDashoffset = offset.toFixed(2);
      }
      if (marker) {
        const angle = (marginPct / 100) * 360 - 90;
        marker.setAttribute("transform", "rotate(" + angle.toFixed(1) + ")");
      }

      // Single currency code in primary CTA button (never duplicated)
      const addBtn = document.getElementById("w30AddBtn");
      if (addBtn) {
        addBtn.textContent = "Add to Basket · " + formattedPrice;
      }

      // HUD degree readout
      let displayDeg = Math.round(((currentDeg % 360) + 360) % 360);
      if (displayDeg === 360) displayDeg = 0;
      setText("w30HudAngle", String(displayDeg).padStart(3, "0") + "° · SLOT " + (activeSlotIdx + 1) + " / " + SLOT_COUNT);

      if (dotsContainer) {
        const dots = dotsContainer.querySelectorAll(".w30-dot");
        dots.forEach(function (d, i) {
          d.setAttribute("aria-selected", i === activeSlotIdx ? "true" : "false");
        });
      }
    }

    function renderWheelFrame() {
      const geom = getStageGeometry();
      const frontIdx = getFrontSlotIndex(currentDeg);
      if (frontIdx !== activeSlotIdx) {
        activeSlotIdx = frontIdx;
        updateInspector();
      } else {
        let displayDeg = Math.round(((currentDeg % 360) + 360) % 360);
        if (displayDeg === 360) displayDeg = 0;
        setText("w30HudAngle", String(displayDeg).padStart(3, "0") + "° · SLOT " + (activeSlotIdx + 1) + " / " + SLOT_COUNT);
      }

      slotEls.forEach(function (el, idx) {
        const pose = computeSlotPose(idx, currentDeg, geom);
        el.style.zIndex = String(pose.zIndex);
        el.style.opacity = pose.opacity.toFixed(3);
        el.style.transform =
          "translate3d(" + pose.x.toFixed(2) + "px, " + pose.y.toFixed(2) + "px, 0) scale(" + pose.scale.toFixed(4) + ")";
        el.classList.toggle("is-front", idx === activeSlotIdx);
        el.setAttribute("aria-current", idx === activeSlotIdx ? "true" : "false");

        const img = el.querySelector(".w30-slot-img");
        if (img) {
          img.style.filter =
            "brightness(" + pose.brightness.toFixed(3) + ") drop-shadow(0 16px 18px var(--w30-floor-shadow))";
        }
      });
    }

    function startLoop() {
      if (rafId !== null || document.hidden) return;
      rafId = window.requestAnimationFrame(tick);
    }

    function tick() {
      rafId = null;
      if (document.hidden) return;

      if (isDragging) {
        renderWheelFrame();
        return;
      }

      if (isReducedMotion()) {
        currentDeg = targetDeg;
        velocity = 0;
        renderWheelFrame();
        return;
      }

      if (Math.abs(velocity) > 0.04) {
        currentDeg += velocity;
        velocity *= 0.88;
        targetDeg = snapToStep(currentDeg);
        renderWheelFrame();
        startLoop();
        return;
      }

      const diff = targetDeg - currentDeg;
      if (Math.abs(diff) > 0.08) {
        currentDeg += diff * 0.16;
        renderWheelFrame();
        startLoop();
      } else {
        currentDeg = targetDeg;
        renderWheelFrame();
      }
    }

    function stepWheel(deltaSteps) {
      const base = snapToStep(targetDeg);
      targetDeg = base + deltaSteps * STEP_DEGREES;
      velocity = 0;
      if (isReducedMotion()) {
        currentDeg = targetDeg;
        renderWheelFrame();
      } else {
        startLoop();
      }
    }

    function rotateToSlot(slotIdx) {
      const delta = shortestDelta(currentDeg, slotIdx * STEP_DEGREES);
      targetDeg = snapToStep(currentDeg + delta);
      velocity = 0;
      if (isReducedMotion()) {
        currentDeg = targetDeg;
        renderWheelFrame();
      } else {
        startLoop();
      }
    }

    // Pointer / touch drag
    if (stageViewport) {
      stageViewport.addEventListener("pointerdown", function (e) {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        isDragging = true;
        dragMoved = false;
        dragStartX = e.clientX;
        dragLastX = e.clientX;
        dragStartDeg = currentDeg;
        velocity = 0;
        if (typeof stageViewport.setPointerCapture === "function") {
          try { stageViewport.setPointerCapture(e.pointerId); } catch (_) {}
        }
      });

      stageViewport.addEventListener("pointermove", function (e) {
        if (!isDragging) return;
        const dxTotal = e.clientX - dragStartX;
        const dxStep = e.clientX - dragLastX;
        dragLastX = e.clientX;
        if (Math.abs(dxTotal) > 6) dragMoved = true;
        const sensitivity = 0.28;
        currentDeg = dragStartDeg - dxTotal * sensitivity;
        velocity = -dxStep * sensitivity * 0.7;
        targetDeg = snapToStep(currentDeg);
        renderWheelFrame();
      });

      const endDrag = function () {
        if (!isDragging) return;
        isDragging = false;
        if (isReducedMotion()) {
          targetDeg = snapToStep(currentDeg);
          currentDeg = targetDeg;
          velocity = 0;
          renderWheelFrame();
        } else {
          targetDeg = snapToStep(currentDeg + velocity * 4);
          startLoop();
        }
        window.setTimeout(function () { dragMoved = false; }, 40);
      };

      stageViewport.addEventListener("pointerup", endDrag);
      stageViewport.addEventListener("pointercancel", endDrag);

      // Keyboard navigation on stage
      stageViewport.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") {
          e.preventDefault();
          stepWheel(1);
        } else if (e.key === "ArrowLeft") {
          e.preventDefault();
          stepWheel(-1);
        } else if (e.key === "Home") {
          e.preventDefault();
          rotateToSlot(0);
        } else if (e.key === "End") {
          e.preventDefault();
          rotateToSlot(SLOT_COUNT - 1);
        }
      });
    }

    const prevBtn = document.getElementById("w30PrevBtn");
    const nextBtn = document.getElementById("w30NextBtn");
    if (prevBtn) prevBtn.addEventListener("click", function () { stepWheel(-1); });
    if (nextBtn) nextBtn.addEventListener("click", function () { stepWheel(1); });

    // Basket drawer & toast
    const drawer = document.getElementById("w30Drawer");
    const backdrop = document.getElementById("w30DrawerBackdrop");
    const toast = document.getElementById("w30Toast");
    let toastTimer = null;

    function showToast(msg) {
      if (!toast) return;
      toast.textContent = msg;
      toast.classList.add("show");
      window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(function () {
        toast.classList.remove("show");
      }, 2400);
    }

    function setDrawerOpen(open) {
      if (drawer) drawer.classList.toggle("open", open);
      if (backdrop) backdrop.classList.toggle("open", open);
      if (drawer) drawer.setAttribute("aria-hidden", open ? "false" : "true");
    }

    function renderBasket() {
      const body = document.getElementById("w30DrawerBody");
      const countEl = document.getElementById("w30BagCount");
      const totalEl = document.getElementById("w30BagTotal");
      const shipEl = document.getElementById("w30ShipNote");

      const totalQty = basket.reduce(function (sum, item) { return sum + item.qty; }, 0);
      const subtotal = basket.reduce(function (sum, item) { return sum + item.unitPrice * item.qty; }, 0);
      const freeThreshold = (config.locale && config.locale.freeDeliveryThreshold) || 40;

      if (countEl) countEl.textContent = String(totalQty);
      if (totalEl) totalEl.textContent = PB.formatMoney(subtotal, currency);
      if (shipEl) {
        if (subtotal >= freeThreshold) {
          shipEl.textContent = "Qualifies for free standard UK delivery (" + config.dataLabel + ").";
        } else {
          const remaining = Math.max(0, freeThreshold - subtotal);
          shipEl.textContent = "Add " + PB.formatMoney(remaining, currency) + " more for free standard UK delivery (" + config.dataLabel + ").";
        }
      }

      if (!body) return;
      if (basket.length === 0) {
        body.innerHTML = '<p class="w30-sku-note">Your sample basket is empty. Step the 30-degree wheel and add any SKU to preview basket totals (' + PB.escapeHtml(config.dataLabel) + ').</p>';
        return;
      }

      body.innerHTML = basket.map(function (item, idx) {
        const extHtml = item.externalUseOnly
          ? '<span class="w30-bag-ext">' + EXTERNAL_USE_LABEL + "</span>"
          : "";
        return (
          '<div class="w30-bag-item">' +
          '<img class="w30-bag-thumb" src="' + PB.escapeHtml(item.img) + '" alt="' + PB.escapeHtml(item.name) + '" />' +
          "<div>" +
          '<p class="w30-bag-name">' + PB.escapeHtml(item.name) + "</p>" +
          '<p class="w30-bag-meta">' + PB.escapeHtml(item.packLabel) + " · Qty " + item.qty + " · " + PB.escapeHtml(PB.formatMoney(item.unitPrice * item.qty, currency)) + "</p>" +
          extHtml +
          "</div>" +
          '<button type="button" class="w30-step-btn" data-remove-idx="' + idx + '" aria-label="Remove ' + PB.escapeHtml(item.name) + '">Remove</button>' +
          "</div>"
        );
      }).join("");

      body.querySelectorAll("[data-remove-idx]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const rmIdx = Number(btn.getAttribute("data-remove-idx"));
          if (!Number.isNaN(rmIdx)) {
            basket.splice(rmIdx, 1);
            renderBasket();
          }
        });
      });
    }

    const addBtn = document.getElementById("w30AddBtn");
    if (addBtn) {
      addBtn.addEventListener("click", function () {
        const product = ringSlots[activeSlotIdx];
        if (!product) return;
        const pack = packSizes[activePackIdx] || { label: "Standard", multiplier: 1 };
        const unitPrice = Number(product.price || 0) * Number(pack.multiplier || 1);
        const existing = basket.find(function (b) { return b.id === product.id && b.packLabel === pack.label; });
        if (existing) {
          existing.qty += 1;
        } else {
          basket.push({
            id: product.id,
            name: product.name,
            img: product.img,
            packLabel: pack.label,
            unitPrice: unitPrice,
            qty: 1,
            externalUseOnly: Boolean(product.externalUseOnly)
          });
        }
        renderBasket();
        showToast("Added " + product.name + " (" + pack.label + ") · " + PB.formatMoney(unitPrice, currency));
      });
    }

    const openBagBtn = document.getElementById("w30BagBtn");
    const closeBagBtn = document.getElementById("w30CloseDrawer");
    if (openBagBtn) openBagBtn.addEventListener("click", function () { setDrawerOpen(true); });
    if (closeBagBtn) closeBagBtn.addEventListener("click", function () { setDrawerOpen(false); });
    if (backdrop) backdrop.addEventListener("click", function () { setDrawerOpen(false); });

    document.addEventListener("visibilitychange", function () {
      if (document.hidden && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    });

    window.addEventListener("resize", function () {
      renderWheelFrame();
    });

    // Initial render
    renderFilters();
    renderPackSizes();
    renderDots();
    rebuildSlotNodes();
    renderWheelFrame();
    updateInspector();
    renderBasket();

    // Deterministic automation hook for visual QA / reel captures
    globalScope.__driveWheel30 = function (deg) {
      currentDeg = Number(deg) || 0;
      targetDeg = currentDeg;
      velocity = 0;
      renderWheelFrame();
      updateInspector();
    };
  }

  const exported = {
    SLOT_COUNT: SLOT_COUNT,
    STEP_DEGREES: STEP_DEGREES,
    EXTERNAL_USE_LABEL: EXTERNAL_USE_LABEL,
    normaliseAngle: normaliseAngle,
    snapToStep: snapToStep,
    shortestDelta: shortestDelta,
    computeSlotPose: computeSlotPose,
    buildWheelSlots: buildWheelSlots,
    computeExampleMargin: computeExampleMargin,
    initWheelPage: initWheelPage
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = exported;
  }
  if (globalScope) {
    globalScope.PBWheel30 = exported;
  }

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", initWheelPage);
    } else {
      initWheelPage();
    }
  }
})(typeof window !== "undefined" ? window : globalThis);
