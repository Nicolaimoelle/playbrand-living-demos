/**
 * Play Brand — Shared Client Configuration Loader
 * Loads ./client_config.json by default, or ./configs/<slug>.client_config.json
 * when ?config=<slug> is passed via query string.
 * Contains zero flagship client strings, product names, or client-specific paths.
 */

(function (globalScope) {
  "use strict";

  const SAFE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

  /**
   * Resolve active config query parameter if valid.
   * @param {string} [search]
   * @returns {string | null}
   */
  function getRequestedConfigSlug(search) {
    const rawSearch = typeof search === "string"
      ? search
      : (typeof window !== "undefined" && window.location ? window.location.search : "");
    const params = new URLSearchParams(rawSearch);
    const slug = (params.get("config") || "").trim().toLowerCase();
    if (!slug) return null;
    return SAFE_SLUG_RE.test(slug) ? slug : null;
  }

  /**
   * Resolve configuration JSON URL from query string.
   * @param {string} [search]
   * @returns {string}
   */
  function resolveConfigUrl(search) {
    const slug = getRequestedConfigSlug(search);
    return slug ? "./configs/" + slug + ".client_config.json" : "./client_config.json";
  }

  /**
   * Escape untrusted or dynamic strings for safe HTML interpolation.
   * @param {unknown} value
   * @returns {string}
   */
  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Format currency strictly using ISO letter codes (e.g., "GBP 12.99", "DKK 349").
   * Never emits pound or currency symbols.
   * @param {number} amount
   * @param {string} [currency]
   * @returns {string}
   */
  function formatMoney(amount, currency) {
    const code = (currency || "GBP").toUpperCase();
    const num = Number(amount || 0);
    if (code === "DKK") {
      return code + " " + Math.round(num).toLocaleString("en-GB");
    }
    return code + " " + num.toFixed(2);
  }

  /**
   * Replace {{TOKEN}} placeholders in a template string using config tokens.
   * @param {string} template
   * @param {Record<string, string>} tokens
   * @returns {string}
   */
  function interpolateTokens(template, tokens) {
    if (!template || !tokens) return String(template || "");
    return String(template).replace(/\{\{([A-Z0-9_]+)\}\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(tokens, key) ? String(tokens[key]) : match;
    });
  }

  /**
   * Build internal demo URL preserving active ?config= query parameter when present.
   * @param {string} href
   * @param {string} [search]
   * @returns {string}
   */
  function withActiveConfig(href, search) {
    const slug = getRequestedConfigSlug(search);
    if (!slug || !href || /^(https?:|mailto:|tel:|#)/i.test(href)) {
      return href;
    }
    const parts = href.split("#");
    const baseAndQuery = parts[0];
    const hash = parts.length > 1 ? "#" + parts.slice(1).join("#") : "";
    const qParts = baseAndQuery.split("?");
    const pathPart = qParts[0];
    const params = new URLSearchParams(qParts[1] || "");
    params.set("config", slug);
    return pathPart + "?" + params.toString() + hash;
  }

  /**
   * Apply shop-accent and theme tokens from config onto document root.
   * @param {any} config
   */
  function applyThemeTokens(config) {
    if (typeof document === "undefined" || !config || !config.theme) return;
    const root = document.documentElement;
    if (config.theme.shopAccent) {
      root.style.setProperty("--shop-accent", config.theme.shopAccent);
    }
    if (config.theme.ctaGold) {
      root.style.setProperty("--pb-cta-gold", config.theme.ctaGold);
    }
    if (config.theme.darkSurface) {
      root.style.setProperty("--pb-obsidian", config.theme.darkSurface);
    }
    if (config.theme.darkRaised) {
      root.style.setProperty("--pb-graphite", config.theme.darkRaised);
    }
    if (config.theme.lightSurface) {
      root.style.setProperty("--pb-titanium", config.theme.lightSurface);
    }
    if (config.theme.lightRaised) {
      root.style.setProperty("--pb-white", config.theme.lightRaised);
    }
  }

  /**
   * Update all internal HTML links inside root element to preserve ?config=<slug>.
   * @param {ParentNode} [container]
   */
  function propagateConfigLinks(container) {
    if (typeof document === "undefined") return;
    const slug = getRequestedConfigSlug();
    if (!slug) return;
    const scope = container || document;
    const anchors = scope.querySelectorAll("a[href]");
    anchors.forEach(function (a) {
      const href = a.getAttribute("href");
      if (!href || a.dataset.pbConfigControl === "true") return;
      if (/\.html(\?|#|$)/i.test(href) || href === "./" || href === "./index.html") {
        a.setAttribute("href", withActiveConfig(href));
      }
    });
  }

  /**
   * Render a subtle top-bar configuration switcher (Default Shop vs Example Shop).
   * @param {HTMLElement | null} container
   * @param {any} config
   */
  function renderConfigSwitcher(container, config) {
    if (!container || typeof window === "undefined") return;
    const activeSlug = getRequestedConfigSlug();
    const pathname = window.location.pathname || "";
    const currentParams = new URLSearchParams(window.location.search);

    const defaultParams = new URLSearchParams(currentParams);
    defaultParams.delete("config");
    const defaultHref = pathname + (defaultParams.toString() ? "?" + defaultParams.toString() : "");

    const exampleParams = new URLSearchParams(currentParams);
    exampleParams.set("config", "example-shop");
    const exampleHref = pathname + "?" + exampleParams.toString();

    const isExample = activeSlug === "example-shop" || (config && config.configId === "example-shop" && !activeSlug);
    const defaultLabel = !isExample && config && config.brand ? config.brand.shortName : "Default Config";

    container.innerHTML =
      '<div class="pb-config-bar" role="navigation" aria-label="Configuration switcher">' +
      '<a class="pb-config-link ' + (activeSlug !== "example-shop" ? "active" : "") + '" data-pb-config-control="true" href="' + escapeHtml(defaultHref || "./") + '">' + escapeHtml(defaultLabel) + "</a>" +
      '<a class="pb-config-link ' + (activeSlug === "example-shop" ? "active" : "") + '" data-pb-config-control="true" href="' + escapeHtml(exampleHref) + '">Example Shop</a>' +
      "</div>";
  }

  /**
   * Render the commercial offer and compliance footer panel.
   * Always self-serve CTA only; never includes a call-booking button.
   * @param {HTMLElement | null} container
   * @param {any} config
   */
  function renderCommercialFooter(container, config) {
    if (!container || !config || !config.commercialOffer || !config.commercialOffer.enabled) return;
    const offer = config.commercialOffer;
    const ctaHref = withActiveConfig(offer.selfServeCtaHref || "storefront.html");
    container.innerHTML =
      '<section class="pb-offer-panel" aria-label="Play Brand commercial deployment overview">' +
      '<div>' +
      '<p class="pb-offer-eyebrow">' + escapeHtml(offer.eyebrow) + "</p>" +
      '<h2 class="pb-offer-title">' + escapeHtml(offer.headline) + "</h2>" +
      '<p class="pb-offer-copy">' + escapeHtml(offer.introFeeText) + " " + escapeHtml(offer.termsText) + "</p>" +
      '<p class="pb-offer-note">' + escapeHtml(offer.complianceNote) + "</p>" +
      "</div>" +
      '<div class="pb-offer-actions">' +
      '<span class="pb-data-pill">' + escapeHtml(offer.dataMarker) + "</span>" +
      '<a class="pb-btn-cta" href="' + escapeHtml(ctaHref) + '">' + escapeHtml(offer.selfServeCtaLabel) + "</a>" +
      "</div>" +
      "</section>";
  }

  /**
   * Fetch and apply the active client configuration JSON.
   * @param {string} [search]
   * @returns {Promise<any>}
   */
  async function loadClientConfig(search) {
    const url = resolveConfigUrl(search);
    let response = await fetch(url, { cache: "no-cache" });
    if (!response.ok && url !== "./client_config.json") {
      response = await fetch("./client_config.json", { cache: "no-cache" });
    }
    if (!response.ok) {
      throw new Error("Failed to load client configuration from " + url);
    }
    const config = await response.json();
    applyThemeTokens(config);
    if (globalScope && globalScope.PBMotion && typeof globalScope.PBMotion.configure === "function") {
      globalScope.PBMotion.configure(config);
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = (config.locale && config.locale.language) || "en-GB";
      propagateConfigLinks(document);
    }
    return config;
  }

  /**
   * Fetch the full product catalogue referenced by client_config.json.
   * @param {any} config
   * @returns {Promise<any[]>}
   */
  async function loadCatalog(config) {
    if (!config || !config.catalog || !config.catalog.sourceUrl) {
      return [];
    }
    const res = await fetch(config.catalog.sourceUrl, { cache: "no-cache" });
    if (!res.ok) {
      throw new Error("Failed to load catalogue from " + config.catalog.sourceUrl);
    }
    return res.json();
  }

  /**
   * Return an external-use-only badge HTML snippet if the product requires one.
   * @param {any} product
   * @returns {string}
   */
  function externalUseBadgeHtml(product) {
    if (!product || !product.externalUseOnly) return "";
    return '<span class="pb-ext-badge">External use only</span>';
  }

  const api = {
    getRequestedConfigSlug: getRequestedConfigSlug,
    resolveConfigUrl: resolveConfigUrl,
    escapeHtml: escapeHtml,
    formatMoney: formatMoney,
    interpolateTokens: interpolateTokens,
    withActiveConfig: withActiveConfig,
    applyThemeTokens: applyThemeTokens,
    propagateConfigLinks: propagateConfigLinks,
    renderConfigSwitcher: renderConfigSwitcher,
    renderCommercialFooter: renderCommercialFooter,
    loadClientConfig: loadClientConfig,
    loadCatalog: loadCatalog,
    externalUseBadgeHtml: externalUseBadgeHtml
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
  if (globalScope) {
    globalScope.PBClientConfig = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
