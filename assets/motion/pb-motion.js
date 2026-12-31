/**
 * Play Brand — Precision Motion Engine (Porsche / Bang & Olufsen Standard)
 * Plain browser JavaScript with zero external dependencies and zero client strings.
 *
 * Capabilities:
 * 1. Continuous staggered cutout levitation via MutationObserver auto-binding
 * 2. Scroll-linked layered Z-depth vertical & cross-screen horizontal parallax ([data-pb-depth], [data-pb-travel="x"])
 * 3. Smooth pointer tilt / gentle 3D perspective on [data-pb-tilt] (hover, drag, graceful touch)
 * 4. Eased numeric transitions, currency counters, gauge sweeps, and Chrono dial sweeps (requestAnimationFrame)
 * 5. Smooth view/tab transitions via document.startViewTransition with CSS fallback
 * 6. Config-driven 30-degree circular 3D product wheel (PBMotion.createWheel, preserve-3d, rotateY, translateZ)
 * 7. Complete prefers-reduced-motion compliance (CSS + live matchMedia check + flat wheel fallback)
 * 8. Optional "motion" & "motion.wheel" block from active client configuration with sensible defaults
 */

(function (globalScope) {
  "use strict";

  const WHEEL_DEFAULTS = Object.freeze({
    stepAngleDeg: 30,
    slots: 12,
    radiusPx: 0,
    tiltXDeg: -11,
    autoOrbit: true,
    autoOrbitSecondsPerStep: 2.8
  });

  const DEFAULTS = Object.freeze({
    enabled: true,
    levitationAmplitudePx: 4.5,
    levitationDurationSec: 6.4,
    tiltMaxDeg: 4.5,
    parallaxStrength: 1.0,
    counterDurationMs: 420,
    wheel: WHEEL_DEFAULTS
  });

  const CUTOUT_SELECTOR = [
    ".pimg-wrap img",
    ".static-hero img",
    "#modalCard > img",
    ".thumb.contain img",
    ".pb-cutout-tray img",
    ".pb-travel-chip img",
    ".card-img-box img",
    ".ing img",
    ".drawer-stage img",
    ".active-ingredient img"
  ].join(", ");

  const CARD_TILT_SELECTOR = [
    ".pcard",
    ".shop-grid .card",
    ".hub-section .card",
    ".lead-card",
    ".ing",
    ".spec-card",
    ".active-ingredient",
    ".metric",
    ".pb-cutout-slot",
    "#ideaList .item"
  ].join(", ");

  const STAGE_TILT_SELECTOR = [
    ".hero-visual",
    ".cinema-box"
  ].join(", ");

  const DURATION_FACTORS = [0.95, 1.04, 1.10, 0.98, 1.06, 1.02, 0.97];

  let settings = {
    enabled: DEFAULTS.enabled,
    levitationAmplitudePx: DEFAULTS.levitationAmplitudePx,
    levitationDurationSec: DEFAULTS.levitationDurationSec,
    tiltMaxDeg: DEFAULTS.tiltMaxDeg,
    parallaxStrength: DEFAULTS.parallaxStrength,
    counterDurationMs: DEFAULTS.counterDurationMs,
    wheel: Object.assign({}, WHEEL_DEFAULTS)
  };
  let reducedMotionOverride = null;
  let mediaQuery = null;
  let initialised = false;
  let staggerCounter = 0;

  const elementMotionState = new WeakMap();
  const counterAnimState = new WeakMap();
  const gaugeAnimState = new WeakMap();
  const dialAnimState = new WeakMap();
  const depthElements = new Set();
  const activeTiltElements = new Set();
  const activeWheels = new Set();

  let parallaxRafId = 0;
  let tiltRafId = 0;
  let scanRafId = 0;
  let observer = null;
  let pointerDown = false;
  let activePointerEl = null;
  let vtTargetLocked = false;

  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function mod(n, m) {
    if (!m) return 0;
    return ((n % m) + m) % m;
  }

  function easeOutQuart(t) {
    return 1 - Math.pow(1 - t, 4);
  }

  function getRaf() {
    if (typeof requestAnimationFrame === "function") {
      return requestAnimationFrame;
    }
    return function (cb) {
      return setTimeout(function () { cb(Date.now()); }, 16);
    };
  }

  function getCaf() {
    if (typeof cancelAnimationFrame === "function") {
      return cancelAnimationFrame;
    }
    return clearTimeout;
  }

  function getNow() {
    return (typeof performance !== "undefined" && typeof performance.now === "function")
      ? performance.now()
      : Date.now();
  }

  /**
   * Check whether prefers-reduced-motion: reduce is active.
   * @returns {boolean}
   */
  function prefersReducedMotion() {
    if (typeof reducedMotionOverride === "boolean") {
      return reducedMotionOverride;
    }
    if (typeof window !== "undefined" && typeof window.matchMedia === "function") {
      return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    return false;
  }

  /**
   * Return true when motion is enabled in config and not suppressed by prefers-reduced-motion.
   * @returns {boolean}
   */
  function isMotionActive() {
    return Boolean(settings.enabled) && !prefersReducedMotion();
  }

  function getElState(el) {
    let st = elementMotionState.get(el);
    if (!st) {
      st = {
        travelX: 0,
        parallaxY: 0,
        rx: 0,
        ry: 0,
        lift: 0,
        nx: 0,
        ny: 0,
        targetRx: 0,
        targetRy: 0,
        targetLift: 0,
        targetNx: 0,
        targetNy: 0,
        hovering: false
      };
      elementMotionState.set(el, st);
    }
    return st;
  }

  /**
   * Compose horizontal travel, vertical layered parallax translate3d, and pointer 3D tilt cleanly.
   * @param {HTMLElement} el
   */
  function applyComposedTransform(el) {
    if (!el || !el.style) return;
    if (!isMotionActive()) {
      el.style.transform = "";
      return;
    }
    const st = getElState(el);
    const totalX = st.travelX;
    const totalY = st.parallaxY + st.lift;
    const hasTilt = Math.abs(st.rx) >= 0.015 || Math.abs(st.ry) >= 0.015 || Math.abs(st.lift) >= 0.03;
    const hasTranslate = Math.abs(totalX) >= 0.04 || Math.abs(st.parallaxY) >= 0.04;

    if (hasTilt) {
      el.style.transform =
        "perspective(920px) translate3d(" +
        totalX.toFixed(2) +
        "px, " +
        totalY.toFixed(2) +
        "px, 0) rotateX(" +
        st.rx.toFixed(2) +
        "deg) rotateY(" +
        st.ry.toFixed(2) +
        "deg)";
    } else if (hasTranslate) {
      el.style.transform =
        "translate3d(" + totalX.toFixed(2) + "px, " + st.parallaxY.toFixed(2) + "px, 0)";
    } else {
      el.style.transform = "";
    }
  }

  function resetAllMotionTransforms() {
    depthElements.forEach(function (el) {
      const st = getElState(el);
      st.travelX = 0;
      st.parallaxY = 0;
      if (el && el.style) el.style.transform = "";
    });
    activeTiltElements.forEach(function (el) {
      const st = getElState(el);
      st.rx = 0;
      st.ry = 0;
      st.lift = 0;
      st.nx = 0;
      st.ny = 0;
      st.targetRx = 0;
      st.targetRy = 0;
      st.targetLift = 0;
      st.targetNx = 0;
      st.targetNy = 0;
      st.hovering = false;
      if (el && el.classList) el.classList.remove("pb-tilting");
      if (el && el.style) {
        el.style.removeProperty("--pb-tilt-nx");
        el.style.removeProperty("--pb-tilt-ny");
        el.style.transform = "";
      }
    });
    activeTiltElements.clear();
  }

  function notifyWheels() {
    activeWheels.forEach(function (w) {
      if (w && typeof w.refresh === "function") {
        w.refresh();
      }
    });
  }

  function syncRootAttributes() {
    if (typeof document === "undefined" || !document.documentElement) return;
    const root = document.documentElement;
    const reduced = prefersReducedMotion();
    root.dataset.pbMotion = settings.enabled ? "on" : "off";
    root.dataset.pbReducedMotion = reduced ? "true" : "false";
    root.style.setProperty("--pb-levitate-amp", settings.levitationAmplitudePx.toFixed(2) + "px");
    root.style.setProperty("--pb-levitate-dur", settings.levitationDurationSec.toFixed(2) + "s");
  }

  /**
   * Apply optional "motion" (and nested "motion.wheel") block from client_config.json with sensible defaults.
   * @param {any} [motionOrConfig]
   * @returns {object}
   */
  function configure(motionOrConfig) {
    let raw = null;
    if (motionOrConfig && typeof motionOrConfig === "object") {
      if (
        Object.prototype.hasOwnProperty.call(motionOrConfig, "schemaVersion") ||
        Object.prototype.hasOwnProperty.call(motionOrConfig, "brand")
      ) {
        raw = motionOrConfig.motion || null;
      } else {
        raw = motionOrConfig;
      }
    }

    const nextWheel = Object.assign({}, WHEEL_DEFAULTS);
    const next = {
      enabled: DEFAULTS.enabled,
      levitationAmplitudePx: DEFAULTS.levitationAmplitudePx,
      levitationDurationSec: DEFAULTS.levitationDurationSec,
      tiltMaxDeg: DEFAULTS.tiltMaxDeg,
      parallaxStrength: DEFAULTS.parallaxStrength,
      counterDurationMs: DEFAULTS.counterDurationMs,
      wheel: nextWheel
    };

    if (raw && typeof raw === "object") {
      if (typeof raw.enabled === "boolean") {
        next.enabled = raw.enabled;
      }
      if (typeof raw.levitationAmplitudePx === "number" && Number.isFinite(raw.levitationAmplitudePx)) {
        next.levitationAmplitudePx = clamp(raw.levitationAmplitudePx, 0, 10);
      }
      if (typeof raw.levitationDurationSec === "number" && Number.isFinite(raw.levitationDurationSec)) {
        next.levitationDurationSec = clamp(raw.levitationDurationSec, 3, 16);
      }
      if (typeof raw.tiltMaxDeg === "number" && Number.isFinite(raw.tiltMaxDeg)) {
        next.tiltMaxDeg = clamp(raw.tiltMaxDeg, 0, 12);
      }
      if (typeof raw.parallaxStrength === "number" && Number.isFinite(raw.parallaxStrength)) {
        next.parallaxStrength = clamp(raw.parallaxStrength, 0, 3);
      }
      if (typeof raw.counterDurationMs === "number" && Number.isFinite(raw.counterDurationMs)) {
        next.counterDurationMs = clamp(raw.counterDurationMs, 0, 2000);
      }

      if (raw.wheel && typeof raw.wheel === "object") {
        const rw = raw.wheel;
        if (typeof rw.stepAngleDeg === "number" && Number.isFinite(rw.stepAngleDeg) && rw.stepAngleDeg > 0) {
          nextWheel.stepAngleDeg = clamp(rw.stepAngleDeg, 10, 120);
        }
        if (typeof rw.slots === "number" && Number.isFinite(rw.slots)) {
          nextWheel.slots = Math.round(clamp(rw.slots, 3, 36));
        }
        if (typeof rw.radiusPx === "number" && Number.isFinite(rw.radiusPx)) {
          nextWheel.radiusPx = clamp(rw.radiusPx, 0, 600);
        }
        if (typeof rw.tiltXDeg === "number" && Number.isFinite(rw.tiltXDeg)) {
          nextWheel.tiltXDeg = clamp(rw.tiltXDeg, -35, 35);
        }
        if (typeof rw.autoOrbit === "boolean") {
          nextWheel.autoOrbit = rw.autoOrbit;
        }
        if (typeof rw.autoOrbitSecondsPerStep === "number" && Number.isFinite(rw.autoOrbitSecondsPerStep)) {
          nextWheel.autoOrbitSecondsPerStep = clamp(rw.autoOrbitSecondsPerStep, 0.8, 20);
        }
      }
    }

    settings = next;
    syncRootAttributes();

    if (!isMotionActive()) {
      resetAllMotionTransforms();
    } else if (typeof document !== "undefined") {
      scan(document);
      scheduleParallax();
    }
    notifyWheels();

    return getSettings();
  }

  function getSettings() {
    return Object.assign({}, settings, {
      wheel: Object.assign({}, settings.wheel)
    });
  }

  /**
   * Tag cutout images, tilt cards/stages, and layered Z-depth / horizontal travel nodes inside root.
   * @param {ParentNode | Element} [root]
   */
  function scan(root) {
    if (typeof document === "undefined") return;
    const scope = root || document;
    if (!scope.querySelectorAll) return;

    // 1. Cutout levitation
    const cutouts = scope.querySelectorAll(CUTOUT_SELECTOR);
    cutouts.forEach(function (img) {
      if (img.dataset.pbLevitate === "off" || img.closest("[data-pb-no-levitate]") || img.closest(".pb-wheel")) return;
      if (!img.hasAttribute("data-pb-levitate")) {
        const idx = staggerCounter++;
        const delaySec = -((idx % 7) * 0.92);
        const durSec = settings.levitationDurationSec * DURATION_FACTORS[idx % DURATION_FACTORS.length];
        img.setAttribute("data-pb-levitate", "true");
        img.style.setProperty("--pb-levitate-delay", delaySec.toFixed(2) + "s");
        img.style.setProperty("--pb-levitate-item-dur", durSec.toFixed(2) + "s");
      }
    });

    // 2. Card & stage tilt attributes (never tilt parents wrapping a preserve-3d .pb-wheel)
    const cards = scope.querySelectorAll(CARD_TILT_SELECTOR);
    cards.forEach(function (el) {
      if (!el.hasAttribute("data-pb-tilt") && el.dataset.pbNoTilt !== "true") {
        el.setAttribute("data-pb-tilt", "card");
      }
    });

    const stages = scope.querySelectorAll(STAGE_TILT_SELECTOR);
    stages.forEach(function (el) {
      if (el.dataset.pbNoTilt === "true" || (el.querySelector && el.querySelector(".pb-wheel"))) {
        if (el.getAttribute("data-pb-tilt") === "stage") {
          el.removeAttribute("data-pb-tilt");
        }
        return;
      }
      if (!el.hasAttribute("data-pb-tilt")) {
        el.setAttribute("data-pb-tilt", "stage");
      }
    });

    // 3. Layered Z-depth & cross-screen horizontal travel targets
    if (
      scope.nodeType === 1 &&
      scope.hasAttribute &&
      (scope.hasAttribute("data-pb-depth") || scope.hasAttribute("data-pb-travel"))
    ) {
      depthElements.add(scope);
    }
    const layeredNodes = scope.querySelectorAll("[data-pb-depth], [data-pb-travel]");
    layeredNodes.forEach(function (el) {
      depthElements.add(el);
    });

    if (depthElements.size > 0 && isMotionActive()) {
      scheduleParallax();
    }
  }

  function scheduleScan() {
    if (scanRafId || typeof document === "undefined") return;
    const raf = getRaf();
    scanRafId = raf(function () {
      scanRafId = 0;
      scan(document);
    });
  }

  /**
   * Update layered Z-depth vertical parallax and cross-screen horizontal travel using requestAnimationFrame.
   */
  function updateParallaxFrame() {
    parallaxRafId = 0;
    if (typeof window === "undefined" || typeof document === "undefined") return;
    if (!isMotionActive()) {
      resetAllMotionTransforms();
      return;
    }

    const vh = window.innerHeight || 800;
    const scrollY = window.scrollY || window.pageYOffset || 0;
    const topRamp = clamp(scrollY / 140, 0, 1);

    depthElements.forEach(function (el) {
      if (!el.isConnected) {
        depthElements.delete(el);
        return;
      }
      const depth = parseFloat(el.getAttribute("data-pb-depth") || "0");
      const travelAxis = (el.getAttribute("data-pb-travel") || "").toLowerCase();
      const travelSpan = parseFloat(el.getAttribute("data-pb-travel-span") || "150");
      const st = getElState(el);

      if (settings.parallaxStrength === 0) {
        st.travelX = 0;
        st.parallaxY = 0;
        applyComposedTransform(el);
        return;
      }

      const rect = el.getBoundingClientRect();
      const naturalTop = rect.top - st.parallaxY;
      const docTop = naturalTop + scrollY;
      const centerDelta = (vh * 0.5) - (naturalTop + rect.height * 0.5);

      if (Number.isFinite(depth) && depth !== 0) {
        const ramp = docTop < vh ? topRamp : 1;
        const rawY = centerDelta * depth * settings.parallaxStrength * 0.22 * ramp;
        st.parallaxY = clamp(rawY, -28, 28);
      } else {
        st.parallaxY = 0;
      }

      if (travelAxis === "x" && Number.isFinite(travelSpan) && travelSpan !== 0) {
        const vw = window.innerWidth || 1280;
        const mobileScale = vw < 640 ? 0.52 : 1.0;
        const normProgress = clamp(centerDelta / Math.max(260, vh * 0.68), -1.0, 1.0);
        st.travelX = normProgress * travelSpan * mobileScale * settings.parallaxStrength;
      } else {
        st.travelX = 0;
      }

      applyComposedTransform(el);
    });
  }

  function scheduleParallax() {
    if (parallaxRafId || typeof window === "undefined") return;
    const raf = getRaf();
    parallaxRafId = raf(updateParallaxFrame);
  }

  /**
   * Step smooth pointer tilt interpolation loop via requestAnimationFrame.
   */
  function stepTilts() {
    tiltRafId = 0;
    if (!isMotionActive()) {
      resetAllMotionTransforms();
      return;
    }

    activeTiltElements.forEach(function (el) {
      if (!el.isConnected) {
        activeTiltElements.delete(el);
        return;
      }
      const st = getElState(el);
      const k = st.hovering ? 0.18 : 0.14;
      st.rx += (st.targetRx - st.rx) * k;
      st.ry += (st.targetRy - st.ry) * k;
      st.lift += (st.targetLift - st.lift) * k;
      st.nx += (st.targetNx - st.nx) * k;
      st.ny += (st.targetNy - st.ny) * k;

      el.style.setProperty("--pb-tilt-nx", st.nx.toFixed(3));
      el.style.setProperty("--pb-tilt-ny", st.ny.toFixed(3));
      applyComposedTransform(el);

      const atRest =
        !st.hovering &&
        Math.abs(st.rx) < 0.02 &&
        Math.abs(st.ry) < 0.02 &&
        Math.abs(st.lift) < 0.04;

      if (atRest) {
        st.rx = 0;
        st.ry = 0;
        st.lift = 0;
        st.nx = 0;
        st.ny = 0;
        el.classList.remove("pb-tilting");
        el.style.removeProperty("--pb-tilt-nx");
        el.style.removeProperty("--pb-tilt-ny");
        applyComposedTransform(el);
        activeTiltElements.delete(el);
      }
    });

    if (activeTiltElements.size > 0) {
      const raf = getRaf();
      tiltRafId = raf(stepTilts);
    }
  }

  function scheduleTiltStep() {
    if (tiltRafId) return;
    const raf = getRaf();
    tiltRafId = raf(stepTilts);
  }

  function releaseTiltElement(el) {
    if (!el) return;
    const st = getElState(el);
    st.hovering = false;
    st.targetRx = 0;
    st.targetRy = 0;
    st.targetLift = 0;
    st.targetNx = 0;
    st.targetNy = 0;
    activeTiltElements.add(el);
    scheduleTiltStep();
  }

  function updateTiltFromEvent(el, e) {
    if (!el || !isMotionActive() || settings.tiltMaxDeg <= 0) return;
    const rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return;

    const mode = el.getAttribute("data-pb-tilt") || "card";
    const customMax = parseFloat(el.getAttribute("data-pb-tilt-max") || "");
    let maxDeg = Number.isFinite(customMax)
      ? customMax
      : (mode === "stage" ? settings.tiltMaxDeg * 0.45 : settings.tiltMaxDeg);

    const isTouch = e.pointerType === "touch";
    if (isTouch) {
      maxDeg *= 0.38;
    } else if (pointerDown) {
      maxDeg *= 1.12;
    }

    const nx = clamp((e.clientX - rect.left) / rect.width - 0.5, -0.5, 0.5);
    const ny = clamp((e.clientY - rect.top) / rect.height - 0.5, -0.5, 0.5);

    const st = getElState(el);
    st.hovering = true;
    st.targetRy = nx * 2 * maxDeg;
    st.targetRx = -ny * 2 * maxDeg;
    st.targetLift = (mode === "card" && !isTouch) ? -2.0 : 0;
    st.targetNx = nx * 2;
    st.targetNy = ny * 2;

    el.classList.add("pb-tilting");
    activeTiltElements.add(el);
    scheduleTiltStep();
  }

  /**
   * Format currency strictly with 3-letter ISO currency codes (GBP, DKK, USD).
   * @param {number} amount
   * @param {string} [currency]
   * @returns {string}
   */
  function formatIsoMoney(amount, currency) {
    if (globalScope && globalScope.PBClientConfig && typeof globalScope.PBClientConfig.formatMoney === "function") {
      return globalScope.PBClientConfig.formatMoney(amount, currency);
    }
    const code = String(currency || "GBP").toUpperCase();
    const num = Number(amount || 0);
    if (code === "DKK") {
      return code + " " + Math.round(num).toLocaleString("en-GB");
    }
    return code + " " + num.toFixed(2);
  }

  function parseTrailingNumber(text) {
    if (!text) return null;
    const cleaned = String(text).replace(/,/g, "");
    const matches = cleaned.match(/-?\d+(?:\.\d+)?/g);
    if (!matches || !matches.length) return null;
    const num = Number(matches[matches.length - 1]);
    return Number.isFinite(num) ? num : null;
  }

  /**
   * Animate a numeric readout smoothly via requestAnimationFrame with ease-out quartic damping.
   * Jumps straight to the final value when prefers-reduced-motion is active.
   */
  function animateNumber(el, toValue, options) {
    if (!el) return;
    const opts = options || {};
    const target = Number(toValue || 0);
    const decimals = typeof opts.decimals === "number" ? opts.decimals : 0;
    const prefix = opts.prefix || "";
    const suffix = opts.suffix || "";
    const duration = typeof opts.durationMs === "number" ? opts.durationMs : settings.counterDurationMs;
    const caf = getCaf();
    const raf = getRaf();

    const formatVal = typeof opts.format === "function"
      ? opts.format
      : function (v) {
          const fixed = decimals > 0
            ? v.toFixed(decimals)
            : Math.round(v).toLocaleString("en-GB");
          return prefix + fixed + suffix;
        };

    let state = counterAnimState.get(el);
    if (!state) {
      state = { rafId: 0, value: undefined };
      counterAnimState.set(el, state);
    }
    if (state.rafId) {
      caf(state.rafId);
      state.rafId = 0;
    }

    let start;
    if (typeof opts.from === "number" && Number.isFinite(opts.from)) {
      start = opts.from;
    } else if (typeof state.value === "number" && Number.isFinite(state.value)) {
      start = state.value;
    } else {
      const parsed = parseTrailingNumber(el.textContent);
      start = parsed !== null ? parsed : target;
    }

    if (!isMotionActive() || duration <= 0 || Math.abs(target - start) < 0.0005) {
      state.value = target;
      el.textContent = formatVal(target);
      return;
    }

    const t0 = getNow();
    function frame(now) {
      const ts = typeof now === "number" ? now : getNow();
      const elapsed = Math.max(0, ts - t0);
      const p = clamp(elapsed / duration, 0, 1);
      const eased = easeOutQuart(p);
      const cur = start + (target - start) * eased;
      state.value = cur;
      el.textContent = formatVal(cur);
      if (p < 1) {
        state.rafId = raf(frame);
      } else {
        state.rafId = 0;
        state.value = target;
        el.textContent = formatVal(target);
      }
    }
    state.rafId = raf(frame);
  }

  /**
   * Animate an ISO currency readout (e.g. "GBP 12.99", "Basket GBP 35.98").
   */
  function animateMoney(el, toAmount, currency, options) {
    if (!el) return;
    const opts = options || {};
    const code = currency || "GBP";
    const prefix = opts.prefix || "";
    const suffix = opts.suffix || "";
    animateNumber(el, toAmount, {
      from: opts.from,
      durationMs: opts.durationMs,
      format: function (val) {
        return prefix + formatIsoMoney(val, code) + suffix;
      }
    });
  }

  /**
   * Animate a horizontal meter/gauge bar sweep (0..100%) and optional percentage label via rAF.
   */
  function animateGauge(fillEl, toPercent, options) {
    if (!fillEl) return;
    const opts = options || {};
    const target = clamp(Number(toPercent || 0), 0, 100);
    const labelEl = opts.labelEl || null;
    const duration = typeof opts.durationMs === "number" ? opts.durationMs : settings.counterDurationMs;
    const caf = getCaf();
    const raf = getRaf();

    let state = gaugeAnimState.get(fillEl);
    if (!state) {
      state = { rafId: 0, value: undefined };
      gaugeAnimState.set(fillEl, state);
    }
    if (state.rafId) {
      caf(state.rafId);
      state.rafId = 0;
    }

    const start = typeof state.value === "number"
      ? state.value
      : (parseFloat(fillEl.style && fillEl.style.width ? fillEl.style.width : "0") || 0);

    if (fillEl.style) {
      fillEl.style.transition = "none";
    }

    if (!isMotionActive() || duration <= 0 || Math.abs(target - start) < 0.05) {
      state.value = target;
      if (fillEl.style) fillEl.style.width = target.toFixed(1) + "%";
      if (labelEl) labelEl.textContent = Math.round(target) + "%";
      return;
    }

    const t0 = getNow();
    function frame(now) {
      const ts = typeof now === "number" ? now : getNow();
      const p = clamp(Math.max(0, ts - t0) / duration, 0, 1);
      const cur = start + (target - start) * easeOutQuart(p);
      state.value = cur;
      if (fillEl.style) fillEl.style.width = cur.toFixed(1) + "%";
      if (labelEl) labelEl.textContent = Math.round(cur) + "%";
      if (p < 1) {
        state.rafId = raf(frame);
      } else {
        state.rafId = 0;
        state.value = target;
        if (fillEl.style) fillEl.style.width = target.toFixed(1) + "%";
        if (labelEl) labelEl.textContent = Math.round(target) + "%";
      }
    }
    state.rafId = raf(frame);
  }

  /**
   * Animate a Porsche Chrono-style dial (SVG arc stroke-dashoffset + needle rotation) via rAF.
   * @param {HTMLElement | null} dialRoot
   * @param {number} toRatio - 0..1 ratio
   * @param {{ circumference?: number, labelEl?: HTMLElement | null, formatLabel?: (r: number) => string, durationMs?: number }} [options]
   */
  function animateDial(dialRoot, toRatio, options) {
    if (!dialRoot) return;
    const opts = options || {};
    const target = clamp(Number(toRatio || 0), 0, 1);
    const circ = typeof opts.circumference === "number" ? opts.circumference : 88;
    const duration = typeof opts.durationMs === "number" ? opts.durationMs : settings.counterDurationMs;
    const arcEl = dialRoot.querySelector ? dialRoot.querySelector(".pb-chrono-arc") : null;
    const needleEl = dialRoot.querySelector ? dialRoot.querySelector(".pb-chrono-needle") : null;
    const labelEl = opts.labelEl || (dialRoot.querySelector ? dialRoot.querySelector(".pb-chrono-val") : null);
    const caf = getCaf();
    const raf = getRaf();

    let state = dialAnimState.get(dialRoot);
    if (!state) {
      state = { rafId: 0, value: 0 };
      dialAnimState.set(dialRoot, state);
    }
    if (state.rafId) {
      caf(state.rafId);
      state.rafId = 0;
    }

    function paintDial(r) {
      const dashOffset = circ * (1 - r);
      const deg = -135 + r * 270;
      if (arcEl && arcEl.style) {
        arcEl.style.strokeDasharray = String(circ);
        arcEl.style.strokeDashoffset = dashOffset.toFixed(2);
      }
      if (needleEl && needleEl.style) {
        needleEl.style.transform = "rotate(" + deg.toFixed(1) + "deg)";
      }
      if (labelEl) {
        labelEl.textContent = typeof opts.formatLabel === "function"
          ? opts.formatLabel(r)
          : Math.round(r * 100) + "%";
      }
    }

    const start = state.value;
    if (!isMotionActive() || duration <= 0 || Math.abs(target - start) < 0.002) {
      state.value = target;
      paintDial(target);
      return;
    }

    const t0 = getNow();
    function frame(now) {
      const ts = typeof now === "number" ? now : getNow();
      const p = clamp(Math.max(0, ts - t0) / duration, 0, 1);
      const cur = start + (target - start) * easeOutQuart(p);
      state.value = cur;
      paintDial(cur);
      if (p < 1) {
        state.rafId = raf(frame);
      } else {
        state.rafId = 0;
        state.value = target;
        paintDial(target);
      }
    }
    state.rafId = raf(frame);
  }

  /**
   * Create a config-driven 30-degree circular 3D product wheel / carousel (preserve-3d, rotateY, translateZ).
   * Supports any number of client SKUs via fixed 30deg slot recycling, pointer drag + swipe snap,
   * prev/next buttons, gentle auto-orbit pausing on hover/drag/focus, keyboard ArrowLeft/ArrowRight,
   * onChange callbacks, and a graceful prefers-reduced-motion flat fallback.
   *
   * @param {HTMLElement} container
   * @param {object} [userOptions]
   */
  function createWheel(container, userOptions) {
    if (!container) {
      throw new Error("PBMotion.createWheel requires a container element");
    }

    const opts = Object.assign({}, WHEEL_DEFAULTS, settings.wheel, userOptions || {});
    const doc = container.ownerDocument || (typeof document !== "undefined" ? document : null);
    const stepAngleDeg = (typeof opts.stepAngleDeg === "number" && opts.stepAngleDeg > 0)
      ? opts.stepAngleDeg
      : 30;
    const slotCount = Math.max(
      3,
      Math.round(typeof opts.slots === "number" && opts.slots > 0 ? opts.slots : (360 / stepAngleDeg))
    );
    const tiltXDeg = typeof opts.tiltXDeg === "number" ? opts.tiltXDeg : -11;
    const showNav = opts.showNav !== false;
    const wheelScroll = opts.wheelScroll !== false;
    const slotSizePx = typeof opts.slotSizePx === "number" && opts.slotSizePx > 0 ? opts.slotSizePx : 0;

    let items = Array.isArray(opts.items) ? opts.items.slice() : [];
    let currentStep = 0;
    let targetStep = 0;
    let destroyed = false;
    let rafId = 0;
    let isHovered = false;
    let isFocused = false;
    let isDragging = false;
    let dragMoved = false;
    let dragStartX = 0;
    let dragStartStep = 0;
    let lastDragX = 0;
    let lastDragTime = 0;
    let dragVelocitySteps = 0;
    let wheelAccum = 0;
    let lastFrameTime = getNow();
    let orbitElapsedSec = 0;
    let lastReportedStep = null;

    container.classList.add("pb-wheel");
    container.style.setProperty("--pb-wheel-step-deg", stepAngleDeg + "deg");
    if (slotSizePx > 0) {
      container.style.setProperty("--pb-wheel-slot-size", slotSizePx + "px");
    }
    if (!container.hasAttribute("tabindex")) {
      container.setAttribute("tabindex", "0");
    }
    if (!container.hasAttribute("role")) {
      container.setAttribute("role", "region");
    }
    container.setAttribute("aria-roledescription", "3D product carousel");
    if (!container.hasAttribute("aria-label")) {
      container.setAttribute("aria-label", opts.ariaLabel || "30-degree circular 3D product wheel");
    }

    // Ensure no parent stage tilt warps the true preserve-3d scene
    if (container.closest) {
      const parentStage = container.closest('[data-pb-tilt="stage"]');
      if (parentStage) {
        parentStage.removeAttribute("data-pb-tilt");
        parentStage.dataset.pbNoTilt = "true";
      }
    }

    const scene = doc.createElement("div");
    scene.className = "pb-wheel-scene";
    scene.style.transformStyle = "preserve-3d";

    const plinth = doc.createElement("div");
    plinth.className = "pb-wheel-plinth";

    const ring = doc.createElement("div");
    ring.className = "pb-wheel-ring";
    ring.style.transformStyle = "preserve-3d";

    scene.appendChild(plinth);
    scene.appendChild(ring);
    container.appendChild(scene);

    let prevBtn = null;
    let nextBtn = null;
    if (showNav) {
      prevBtn = doc.createElement("button");
      prevBtn.type = "button";
      prevBtn.className = "pb-wheel-nav pb-wheel-prev";
      prevBtn.setAttribute("aria-label", "Previous product");
      prevBtn.innerHTML = "&#8249;";

      nextBtn = doc.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "pb-wheel-nav pb-wheel-next";
      nextBtn.setAttribute("aria-label", "Next product");
      nextBtn.innerHTML = "&#8250;";

      container.appendChild(prevBtn);
      container.appendChild(nextBtn);
    }

    const slots = [];
    for (let s = 0; s < slotCount; s++) {
      const slotBtn = doc.createElement("button");
      slotBtn.type = "button";
      slotBtn.className = "pb-wheel-slot";
      slotBtn.setAttribute("tabindex", "-1");

      const media = doc.createElement("span");
      media.className = "pb-wheel-media";

      const img = doc.createElement("img");
      img.alt = "";
      img.draggable = false;
      img.decoding = "async";

      media.appendChild(img);
      slotBtn.appendChild(media);
      ring.appendChild(slotBtn);

      const slotRecord = {
        el: slotBtn,
        media: media,
        img: img,
        virtualPos: s,
        lastSrc: ""
      };

      slotBtn.addEventListener("click", function (e) {
        if (dragMoved || !items.length) return;
        e.stopPropagation();
        const vPos = slotRecord.virtualPos;
        const frontStep = Math.round(targetStep);
        if (vPos === frontStep) {
          if (typeof opts.onSelect === "function") {
            opts.onSelect(getActiveItem(), getActiveIndex());
          }
        } else {
          setTargetStep(vPos);
        }
      });

      slots.push(slotRecord);
    }

    function computeRadius() {
      if (typeof opts.radiusPx === "number" && opts.radiusPx > 0) {
        return opts.radiusPx;
      }
      const w = (container.getBoundingClientRect && container.getBoundingClientRect().width) || container.clientWidth || 380;
      if (slotSizePx === 0) {
        const autoSlot = Math.round(clamp(w * 0.22, 76, 106));
        container.style.setProperty("--pb-wheel-slot-size", autoSlot + "px");
      }
      const computed = clamp(w * 0.34, 104, 186);
      return computed;
    }

    function getActiveIndex() {
      if (!items.length) return 0;
      return mod(Math.round(targetStep), items.length);
    }

    function getActiveItem() {
      if (!items.length) return null;
      return items[getActiveIndex()];
    }

    function emitChangeIfNeeded(force) {
      if (!items.length) return;
      const snapped = Math.round(targetStep);
      if (!force && snapped === lastReportedStep) return;
      lastReportedStep = snapped;
      const activeIdx = mod(snapped, items.length);
      const activeItem = items[activeIdx];
      if (typeof opts.onChange === "function") {
        opts.onChange(activeItem, activeIdx, {
          step: snapped,
          total: items.length,
          stepAngleDeg: stepAngleDeg,
          slots: slotCount
        });
      }
    }

    function renderWheelFrame() {
      const flatMode = !isMotionActive();
      if (flatMode) {
        container.setAttribute("data-pb-wheel-flat", "true");
        currentStep = targetStep;
      } else {
        container.removeAttribute("data-pb-wheel-flat");
      }

      if (!items.length) {
        slots.forEach(function (sl) {
          sl.el.style.opacity = "0";
          sl.el.style.pointerEvents = "none";
        });
        return;
      }

      const radius = computeRadius();
      container.style.setProperty("--pb-wheel-diameter", Math.round(radius * 1.92) + "px");

      const centerStep = Math.round(currentStep);
      const halfWindow = Math.floor(slotCount / 2);

      if (flatMode) {
        // Graceful flat reduced-motion presentation (no 3D spin, no levitation)
        ring.style.transform = "none";
        for (let k = 0; k < slotCount; k++) {
          const v = centerStep - halfWindow + k;
          const slotIdx = mod(v, slotCount);
          const sl = slots[slotIdx];
          sl.virtualPos = v;
          const item = items[mod(v, items.length)];
          if (sl.lastSrc !== item.img) {
            sl.lastSrc = item.img;
            sl.img.src = item.img;
            sl.img.alt = item.name || "";
          }
          sl.el.setAttribute("aria-label", item.name || "Product");
          const rel = v - centerStep;
          const isFront = rel === 0;
          sl.el.setAttribute("data-pb-front", isFront ? "true" : "false");
          if (Math.abs(rel) <= 1) {
            const flatX = rel * Math.round(radius * 0.66);
            const flatScale = isFront ? 1 : 0.72;
            sl.el.style.transform = "translate3d(" + flatX + "px, 0, 0)";
            sl.el.style.zIndex = isFront ? "30" : "20";
            sl.el.style.pointerEvents = "auto";
            sl.media.style.transform = "scale(" + flatScale + ")";
            sl.media.style.opacity = isFront ? "1" : "0.52";
            sl.media.style.filter = "none";
          } else {
            sl.el.style.transform = "translate3d(0, 0, 0)";
            sl.el.style.pointerEvents = "none";
            sl.media.style.opacity = "0";
            sl.media.style.filter = "none";
          }
        }
        return;
      }

      // True 3D preserve-3d circular cylinder at stepAngleDeg (default 30deg)
      const ringAngleDeg = -currentStep * stepAngleDeg;
      ring.style.transform =
        "rotateX(" + tiltXDeg.toFixed(2) + "deg) rotateY(" + ringAngleDeg.toFixed(2) + "deg)";

      for (let k = 0; k < slotCount; k++) {
        const v = centerStep - halfWindow + k;
        const slotIdx = mod(v, slotCount);
        const sl = slots[slotIdx];
        sl.virtualPos = v;

        const item = items[mod(v, items.length)];
        if (sl.lastSrc !== item.img) {
          sl.lastSrc = item.img;
          sl.img.src = item.img;
          sl.img.alt = item.name || "";
        }
        sl.el.setAttribute("aria-label", item.name || "Product");

        const slotAngleDeg = v * stepAngleDeg;
        const relAngleRad = ((v - currentStep) * stepAngleDeg * Math.PI) / 180;
        const cosA = Math.cos(relAngleRad);
        const depth = (cosA + 1) * 0.5; // 1 at front (0deg), 0 at back (180deg)
        const isFront = v === centerStep && !isDragging;

        sl.el.setAttribute("data-pb-front", isFront ? "true" : "false");
        sl.el.style.transform =
          "rotateY(" + slotAngleDeg.toFixed(2) + "deg) translateZ(" + radius.toFixed(1) + "px)";
        sl.el.style.zIndex = String(Math.round(10 + depth * 40));
        sl.el.style.pointerEvents = depth > 0.18 ? "auto" : "none";

        const mediaScale = 0.74 + depth * 0.34;
        const mediaOpacity = 0.44 + Math.pow(depth, 1.08) * 0.56;
        const blurPx = depth < 0.55 ? (0.55 - depth) * 1.25 : 0;

        sl.media.style.transform = "scale(" + mediaScale.toFixed(3) + ")";
        sl.media.style.opacity = mediaOpacity.toFixed(3);
        sl.media.style.filter = blurPx > 0.12 ? "blur(" + blurPx.toFixed(2) + "px)" : "none";
      }
    }

    function shouldAutoOrbit() {
      if (!isMotionActive()) return false;
      const autoOn = typeof opts.autoOrbit === "boolean" ? opts.autoOrbit : settings.wheel.autoOrbit;
      if (!autoOn || items.length < 2) return false;
      if (isHovered || isFocused || isDragging) return false;
      if (typeof document !== "undefined" && document.hidden) return false;
      if (typeof opts.isPaused === "function" && opts.isPaused()) return false;
      return true;
    }

    function tickWheel(now) {
      rafId = 0;
      if (destroyed) return;
      const ts = typeof now === "number" ? now : getNow();
      const dtSec = clamp((ts - lastFrameTime) / 1000, 0, 0.1);
      lastFrameTime = ts;

      if (!isMotionActive()) {
        currentStep = targetStep;
        renderWheelFrame();
        return;
      }

      if (!isDragging) {
        const diff = targetStep - currentStep;
        if (Math.abs(diff) > 0.0012) {
          const factor = 1 - Math.pow(0.0015, dtSec > 0 ? dtSec : 0.016);
          currentStep += diff * clamp(factor, 0.08, 0.32);
          if (Math.abs(targetStep - currentStep) <= 0.0012) {
            currentStep = targetStep;
          }
        } else {
          currentStep = targetStep;
        }

        if (shouldAutoOrbit()) {
          orbitElapsedSec += dtSec;
          const intervalSec = clamp(
            Number(opts.autoOrbitSecondsPerStep || settings.wheel.autoOrbitSecondsPerStep || 2.8),
            0.8,
            20
          );
          if (orbitElapsedSec >= intervalSec) {
            orbitElapsedSec = 0;
            targetStep = Math.round(targetStep) + 1;
            emitChangeIfNeeded(false);
          }
        } else {
          orbitElapsedSec = 0;
        }
      }

      renderWheelFrame();

      const needsMoreFrames =
        isDragging ||
        Math.abs(targetStep - currentStep) > 0.0012 ||
        shouldAutoOrbit();

      if (needsMoreFrames && !destroyed) {
        const raf = getRaf();
        rafId = raf(tickWheel);
      }
    }

    function ensureLoop() {
      if (destroyed) return;
      if (!isMotionActive()) {
        currentStep = targetStep;
        renderWheelFrame();
        return;
      }
      if (!rafId) {
        lastFrameTime = getNow();
        const raf = getRaf();
        rafId = raf(tickWheel);
      }
    }

    function setTargetStep(nextStep) {
      targetStep = Math.round(nextStep);
      orbitElapsedSec = 0;
      emitChangeIfNeeded(false);
      ensureLoop();
    }

    function next() {
      setTargetStep(Math.round(targetStep) + 1);
      return getActiveIndex();
    }

    function prev() {
      setTargetStep(Math.round(targetStep) - 1);
      return getActiveIndex();
    }

    function goTo(index) {
      if (!items.length) return 0;
      const desired = mod(Math.round(Number(index || 0)), items.length);
      const curIdx = getActiveIndex();
      let delta = desired - curIdx;
      if (delta > items.length / 2) delta -= items.length;
      if (delta < -items.length / 2) delta += items.length;
      setTargetStep(Math.round(targetStep) + delta);
      return getActiveIndex();
    }

    function setItems(nextItems) {
      items = Array.isArray(nextItems) ? nextItems.slice() : [];
      currentStep = 0;
      targetStep = 0;
      lastReportedStep = null;
      slots.forEach(function (sl) { sl.lastSrc = ""; });
      renderWheelFrame();
      emitChangeIfNeeded(true);
      ensureLoop();
    }

    function refresh() {
      renderWheelFrame();
      ensureLoop();
    }

    // Event listeners: buttons, pointer drag, wheel scroll, hover/focus pause, keyboard arrows
    if (prevBtn) {
      prevBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        prev();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        next();
      });
    }

    const onPointerEnter = function () {
      isHovered = true;
    };
    const onPointerLeave = function () {
      isHovered = false;
      ensureLoop();
    };

    const onPointerDown = function (e) {
      if (e.target && e.target.closest && e.target.closest(".pb-wheel-nav, .orbit-hub, .orbit-caption")) {
        return;
      }
      isDragging = true;
      dragMoved = false;
      dragStartX = e.clientX;
      dragStartStep = currentStep;
      lastDragX = e.clientX;
      lastDragTime = getNow();
      dragVelocitySteps = 0;
      orbitElapsedSec = 0;
      if (container.setPointerCapture && e.pointerId !== undefined) {
        try { container.setPointerCapture(e.pointerId); } catch (_err) {}
      }
      ensureLoop();
    };

    const onPointerMove = function (e) {
      if (!isDragging) return;
      const dx = e.clientX - dragStartX;
      if (Math.abs(dx) > 4) {
        dragMoved = true;
      }
      const pxPerStep = 54;
      currentStep = dragStartStep - dx / pxPerStep;
      targetStep = Math.round(currentStep);

      const now = getNow();
      const dt = Math.max(8, now - lastDragTime);
      dragVelocitySteps = -((e.clientX - lastDragX) / pxPerStep) * (16 / dt);
      lastDragX = e.clientX;
      lastDragTime = now;
      renderWheelFrame();
      emitChangeIfNeeded(false);
    };

    const onPointerUp = function () {
      if (!isDragging) return;
      isDragging = false;
      const momentum = isMotionActive() ? clamp(dragVelocitySteps * 4.2, -3.5, 3.5) : 0;
      setTargetStep(Math.round(currentStep + momentum));
    };

    const onWheel = function (e) {
      if (!wheelScroll) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 1) return;
      if (e.preventDefault) e.preventDefault();
      wheelAccum += delta;
      if (Math.abs(wheelAccum) >= 28) {
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        setTargetStep(Math.round(targetStep) + dir);
      }
    };

    const onKeyDown = function (e) {
      if (!e || !e.key) return;
      if (e.key === "ArrowRight") {
        if (e.preventDefault) e.preventDefault();
        next();
      } else if (e.key === "ArrowLeft") {
        if (e.preventDefault) e.preventDefault();
        prev();
      } else if (e.key === "Home") {
        if (e.preventDefault) e.preventDefault();
        goTo(0);
      } else if (e.key === "End" && items.length > 0) {
        if (e.preventDefault) e.preventDefault();
        goTo(items.length - 1);
      } else if ((e.key === "Enter" || e.key === " ") && e.target === container) {
        if (typeof opts.onSelect === "function" && items.length > 0) {
          if (e.preventDefault) e.preventDefault();
          opts.onSelect(getActiveItem(), getActiveIndex());
        }
      }
    };

    const onFocusIn = function () {
      isFocused = true;
    };
    const onFocusOut = function (e) {
      if (!e || !e.relatedTarget || !(container.contains && container.contains(e.relatedTarget))) {
        isFocused = false;
        ensureLoop();
      }
    };

    container.addEventListener("pointerenter", onPointerEnter);
    container.addEventListener("pointerleave", onPointerLeave);
    container.addEventListener("pointerdown", onPointerDown);
    container.addEventListener("pointermove", onPointerMove);
    container.addEventListener("pointerup", onPointerUp);
    container.addEventListener("pointercancel", onPointerUp);
    container.addEventListener("keydown", onKeyDown);
    container.addEventListener("focusin", onFocusIn);
    container.addEventListener("focusout", onFocusOut);
    if (wheelScroll) {
      container.addEventListener("wheel", onWheel, { passive: false });
    }

    const onResize = function () {
      if (!destroyed) renderWheelFrame();
    };
    if (typeof window !== "undefined" && typeof window.addEventListener === "function") {
      window.addEventListener("resize", onResize, { passive: true });
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      activeWheels.delete(controller);
      if (rafId) {
        getCaf()(rafId);
        rafId = 0;
      }
      container.removeEventListener("pointerenter", onPointerEnter);
      container.removeEventListener("pointerleave", onPointerLeave);
      container.removeEventListener("pointerdown", onPointerDown);
      container.removeEventListener("pointermove", onPointerMove);
      container.removeEventListener("pointerup", onPointerUp);
      container.removeEventListener("pointercancel", onPointerUp);
      container.removeEventListener("keydown", onKeyDown);
      container.removeEventListener("focusin", onFocusIn);
      container.removeEventListener("focusout", onFocusOut);
      if (wheelScroll) {
        container.removeEventListener("wheel", onWheel);
      }
      if (typeof window !== "undefined" && typeof window.removeEventListener === "function") {
        window.removeEventListener("resize", onResize);
      }
      if (scene.parentNode === container) container.removeChild(scene);
      if (prevBtn && prevBtn.parentNode === container) container.removeChild(prevBtn);
      if (nextBtn && nextBtn.parentNode === container) container.removeChild(nextBtn);
      container.classList.remove("pb-wheel");
      container.removeAttribute("data-pb-wheel-flat");
    }

    const controller = {
      next: next,
      prev: prev,
      goTo: goTo,
      setItems: setItems,
      refresh: refresh,
      destroy: destroy,
      getActiveIndex: getActiveIndex,
      getActiveItem: getActiveItem,
      getStep: function () { return Math.round(targetStep); }
    };

    activeWheels.add(controller);
    renderWheelFrame();
    if (opts.emitInitial !== false) {
      emitChangeIfNeeded(true);
    }
    ensureLoop();

    return controller;
  }

  /**
   * Perform a smooth view/tab transition using document.startViewTransition
   * with a clean CSS opacity/transform fallback when unsupported.
   */
  function transitionView(mutateFn, options) {
    if (typeof mutateFn !== "function") return null;
    if (!isMotionActive() || typeof document === "undefined") {
      mutateFn();
      return null;
    }

    const opts = options || {};
    const target = (opts.target && opts.target.style) ? opts.target : null;

    if (typeof document.startViewTransition === "function") {
      let assignedName = false;
      if (target && !vtTargetLocked && target !== document.body && target !== document.documentElement) {
        vtTargetLocked = true;
        assignedName = true;
        target.style.viewTransitionName = "pb-view-target";
      }

      let didMutate = false;
      const runMutation = function () {
        if (!didMutate) {
          didMutate = true;
          mutateFn();
        }
      };
      const cleanup = function () {
        if (assignedName && target && target.style) {
          target.style.viewTransitionName = "";
          vtTargetLocked = false;
        }
      };

      try {
        const vt = document.startViewTransition(runMutation);
        if (vt && vt.finished && typeof vt.finished.finally === "function") {
          vt.finished.finally(cleanup);
        } else {
          cleanup();
        }
        return vt;
      } catch (_err) {
        cleanup();
        runMutation();
        return null;
      }
    }

    mutateFn();
    const fallbackEl = (target && target !== document.body && target !== document.documentElement)
      ? target
      : (document.querySelector("main") || document.querySelector(".wrap") || document.querySelector(".shell"));

    if (fallbackEl && fallbackEl.classList) {
      fallbackEl.classList.remove("pb-view-fallback-enter");
      void fallbackEl.offsetWidth;
      fallbackEl.classList.add("pb-view-fallback-enter");
      const onEnd = function () {
        fallbackEl.classList.remove("pb-view-fallback-enter");
        fallbackEl.removeEventListener("animationend", onEnd);
      };
      fallbackEl.addEventListener("animationend", onEnd);
    }
    return null;
  }

  /**
   * Initialise DOM observers, delegated pointer tilt, passive scroll parallax, and matchMedia listeners.
   */
  function init(optionalConfig) {
    if (optionalConfig !== undefined) {
      configure(optionalConfig);
    } else {
      syncRootAttributes();
    }

    if (initialised || typeof window === "undefined" || typeof document === "undefined") {
      return api;
    }
    initialised = true;

    if (typeof window.matchMedia === "function") {
      mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      const onMotionPrefChange = function () {
        syncRootAttributes();
        if (!isMotionActive()) {
          resetAllMotionTransforms();
        } else {
          scheduleParallax();
        }
        notifyWheels();
      };
      if (typeof mediaQuery.addEventListener === "function") {
        mediaQuery.addEventListener("change", onMotionPrefChange);
      } else if (typeof mediaQuery.addListener === "function") {
        mediaQuery.addListener(onMotionPrefChange);
      }
    }

    window.addEventListener("scroll", scheduleParallax, { passive: true });
    window.addEventListener("resize", scheduleParallax, { passive: true });

    document.addEventListener("pointerdown", function (e) {
      pointerDown = true;
      const el = e.target && e.target.closest ? e.target.closest("[data-pb-tilt]") : null;
      if (el) {
        activePointerEl = el;
        updateTiltFromEvent(el, e);
      }
    }, { passive: true });

    document.addEventListener("pointermove", function (e) {
      const hovered = e.target && e.target.closest ? e.target.closest("[data-pb-tilt]") : null;
      if (activePointerEl && activePointerEl !== hovered) {
        releaseTiltElement(activePointerEl);
      }
      if (hovered) {
        activePointerEl = hovered;
        updateTiltFromEvent(hovered, e);
      } else {
        activePointerEl = null;
      }
    }, { passive: true });

    const onPointerEnd = function (e) {
      pointerDown = false;
      if (e && e.pointerType === "touch" && activePointerEl) {
        releaseTiltElement(activePointerEl);
        activePointerEl = null;
      }
    };
    document.addEventListener("pointerup", onPointerEnd, { passive: true });
    document.addEventListener("pointercancel", function () {
      pointerDown = false;
      if (activePointerEl) {
        releaseTiltElement(activePointerEl);
        activePointerEl = null;
      }
    }, { passive: true });

    document.addEventListener("pointerout", function (e) {
      if (!activePointerEl) return;
      const nextTarget = e.relatedTarget;
      if (!nextTarget || !activePointerEl.contains(nextTarget)) {
        releaseTiltElement(activePointerEl);
        activePointerEl = null;
      }
    }, { passive: true });

    const startDomWatch = function () {
      scan(document);
      scheduleParallax();
      if (typeof MutationObserver === "function" && document.body) {
        observer = new MutationObserver(function (mutations) {
          for (let i = 0; i < mutations.length; i++) {
            if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
              scheduleScan();
              break;
            }
          }
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
    };

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", startDomWatch, { once: true });
    } else {
      startDomWatch();
    }

    return api;
  }

  function setReducedMotionForTest(value) {
    reducedMotionOverride = typeof value === "boolean" ? value : null;
    syncRootAttributes();
    if (!isMotionActive()) {
      resetAllMotionTransforms();
    }
    notifyWheels();
  }

  const api = {
    DEFAULTS: DEFAULTS,
    WHEEL_DEFAULTS: WHEEL_DEFAULTS,
    init: init,
    configure: configure,
    getSettings: getSettings,
    prefersReducedMotion: prefersReducedMotion,
    isMotionActive: isMotionActive,
    scan: scan,
    scheduleParallax: scheduleParallax,
    animateNumber: animateNumber,
    animateMoney: animateMoney,
    animateGauge: animateGauge,
    animateDial: animateDial,
    createWheel: createWheel,
    transitionView: transitionView,
    setReducedMotionForTest: setReducedMotionForTest
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.PBMotion = api;
  }

  if (typeof window !== "undefined" && typeof document !== "undefined") {
    init();
  }
})(typeof window !== "undefined" ? window : globalThis);
