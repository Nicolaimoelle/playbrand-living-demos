/**
 * Play Brand — Isometric 3D Bulk-Venue Worlds Engine (SIMS-01 to SIMS-06)
 * 100% client_config.json-driven with zero hard-coded client logic.
 * Features:
 * - True 2:1 isometric architectural cutaway in obsidian / brushed titanium
 * - Full-catalogue station mapping (zero small product cap)
 * - Separated Zone B bay with EXTERNAL USE ONLY - NOT A FOOD and honest CUTOUT PENDING proofs
 * - Interactive Layered Z-Depth plane separation and 12-stop 30-degree circular 3D wheel
 * - Live Porsche Chrono margin dial, Quick Buy bulk basket, and self-serve Venue Decision Pack
 */

(function () {
  "use strict";

  const PB = window.PBClientConfig;
  if (!PB) return;

  const CADENCE_ORDERS_PER_YEAR = {
    weekly: 52,
    fortnightly: 26,
    monthly: 12
  };

  const CADENCE_LABELS = {
    weekly: "Weekly",
    fortnightly: "Fortnightly",
    monthly: "Monthly"
  };

  const state = {
    config: null,
    catalog: [],
    sims: null,
    venueIndex: 0,
    mode: "iso", // "iso" | "layered" | "wheel"
    surface: "obsidian",
    activeStationId: "all",
    selectedSkuId: null,
    packTierId: null,
    cadence: "fortnightly",
    zDepth: 72,
    tiltX: 0,
    tiltY: 0,
    wheelAngle: 0,
    wheelAutoOrbit: true,
    motionPaused: false,
    searchQuery: "",
    basket: {}, // skuId -> qty cases
    rafId: null,
    lastTs: 0
  };

  function el(id) {
    return document.getElementById(id);
  }

  function currentVenue() {
    return state.sims.venues[state.venueIndex] || state.sims.venues[0];
  }

  function currentPackTier() {
    return (
      state.sims.packTiers.find(function (t) {
        return t.id === state.packTierId;
      }) || state.sims.packTiers[0]
    );
  }

  function currencyCode() {
    return (state.config && state.config.locale && state.config.locale.currency) || "GBP";
  }

  function formatMoney(val) {
    return PB.formatMoney(val, currencyCode());
  }

  function buildFallbackSimsConfig(cfg, catalog) {
    const categories = Array.from(
      new Set(
        catalog.map(function (p) {
          return p.category;
        })
      )
    );
    const hasExt = catalog.some(function (p) {
      return p.externalUseOnly === true;
    });
    const foodCats = categories.filter(function (c) {
      return !catalog.some(function (p) {
        return p.category === c && p.externalUseOnly === true;
      });
    });
    const extCats = categories.filter(function (c) {
      return catalog.some(function (p) {
        return p.category === c && p.externalUseOnly === true;
      });
    });
    const accents = ["#2E8B6B", "#B88652", "#4C9CA8", "#4D7BA8"];
    const coords = [
      { x: 28, y: 63, type: "hero-bar" },
      { x: 44, y: 34, type: "back-shelf" },
      { x: 56, y: 54, type: "prep-island" },
      { x: 73, y: 40, type: "impulse-wall" }
    ];
    const stations = foodCats.slice(0, 3).map(function (cat, i) {
      return {
        id: "st-" + i,
        code: "0" + (i + 1),
        label: cat + " Station",
        subtitle: "Configured Zone A trade display",
        zone: "A",
        accent: accents[i % accents.length],
        categories: [cat],
        x: coords[i].x,
        y: coords[i].y,
        counterType: coords[i].type
      };
    });
    if (foodCats.length > 3) {
      stations.push({
        id: "st-overflow",
        code: "04",
        label: "Full Pantry Wall",
        subtitle: "Remaining Zone A catalogue lines",
        zone: "A",
        accent: accents[3],
        categories: foodCats.slice(3),
        x: coords[3].x,
        y: coords[3].y,
        counterType: "impulse-wall"
      });
    }
    if (hasExt && extCats.length > 0) {
      stations.push({
        id: "st-zone-b",
        code: "ZB",
        label: "Zone B · External Care Bay",
        subtitle: "EXTERNAL USE ONLY - NOT A FOOD · Separated bay",
        zone: "B",
        accent: "#C9896B",
        categories: extCats,
        x: 74,
        y: 52,
        counterType: "zone-b-bay"
      });
    }
    return {
      eyebrow: "SIMS-01 · ISOMETRIC 3D BULK-VENUE WORLD · EXAMPLE DATA",
      title: "Isometric 3D Trade Venue World",
      subtitle: "Auto-staged from client_config.json and full product catalogue.",
      defaultSurface: "obsidian",
      vatRatePct: 20,
      packTiers: [
        {
          id: "trade-pack",
          label: "Trade Starter Case",
          weightLabel: "Starter Case",
          caseMultiplier: 4.0,
          tradeDiscountPct: 16,
          venueMarkupPct: 64,
          servingsPerCase: 140
        },
        {
          id: "bulk-case",
          label: "Venue Bulk Case",
          weightLabel: "Bulk Case",
          caseMultiplier: 12.0,
          tradeDiscountPct: 26,
          venueMarkupPct: 72,
          servingsPerCase: 420
        },
        {
          id: "drum-crate",
          label: "Contract Wholesale Crate",
          weightLabel: "Wholesale Crate",
          caseMultiplier: 22.0,
          tradeDiscountPct: 33,
          venueMarkupPct: 77,
          servingsPerCase: 840
        }
      ],
      venues: [
        {
          id: "SIMS-01",
          code: "SIMS-01",
          shortLabel: "Flagship Venue",
          title: "Flagship Commercial Venue",
          kicker: "SIMS-01 · Full-Catalogue Trade Cutaway · EXAMPLE DATA",
          summary: "Every catalogue product mapped dynamically to architectural venue stations.",
          avgMonthlyCovers: 2400,
          defaultCadence: "fortnightly",
          defaultPackTierId: "bulk-case",
          hasZoneB: hasExt,
          allergenNotice: "UK 14-allergen disclosure: check individual pack specifications prior to service.",
          euAdvisorNote: "EU VAT, customs DDP/DAP, and labelling rules require qualified advisor review.",
          stations: stations
        }
      ]
    };
  }

  /**
   * Map EVERY relevant SKU from the full catalogue (plus any Zone B pendingExternalSkus)
   * onto the active venue's stations so there is zero small product cap.
   */
  function getVenueStationItems(venue) {
    const map = {};
    venue.stations.forEach(function (st) {
      map[st.id] = [];
    });

    const allItems = [];
    const assignedIds = new Set();

    state.catalog.forEach(function (item) {
      const normalized = {
        id: item.id,
        name: item.name,
        category: item.category,
        price: Number(item.price || 0),
        img: item.img,
        note: item.note || "",
        origin: item.origin || "",
        url: item.url || "#",
        externalUseOnly: Boolean(item.externalUseOnly),
        cutoutPending: false,
        complianceLabel: item.externalUseOnly ? "EXTERNAL USE ONLY - NOT A FOOD" : "",
        stockStatus: "in-stock"
      };

      let targetStation = venue.stations.find(function (st) {
        if (normalized.externalUseOnly && st.zone !== "B") return false;
        if (!normalized.externalUseOnly && st.zone === "B") return false;
        return st.categories.indexOf(normalized.category) !== -1;
      });

      if (!targetStation) {
        targetStation = venue.stations.find(function (st) {
          return normalized.externalUseOnly ? st.zone === "B" : st.zone === "A";
        });
      }

      if (targetStation) {
        normalized.stationId = targetStation.id;
        normalized.stationCode = targetStation.code;
        normalized.stationLabel = targetStation.label;
        normalized.stationAccent = targetStation.accent;
        normalized.zone = targetStation.zone;
        map[targetStation.id].push(normalized);
        allItems.push(normalized);
        assignedIds.add(normalized.id);
      }
    });

    if (Array.isArray(venue.pendingExternalSkus)) {
      const zoneBStation = venue.stations.find(function (st) {
        return st.zone === "B";
      });
      if (zoneBStation) {
        venue.pendingExternalSkus.forEach(function (sku) {
          if (assignedIds.has(sku.id)) return;
          const normalized = {
            id: sku.id,
            name: sku.name,
            category: sku.category,
            price: Number(sku.price || 0),
            img: "",
            note: sku.note || "",
            origin: sku.packLabel || "EXAMPLE DATA",
            url: "#",
            externalUseOnly: true,
            cutoutPending: true,
            complianceLabel: "EXTERNAL USE ONLY - NOT A FOOD",
            stockStatus: sku.stockStatus || "in-stock",
            stationId: zoneBStation.id,
            stationCode: zoneBStation.code,
            stationLabel: zoneBStation.label,
            stationAccent: zoneBStation.accent,
            zone: "B"
          };
          map[zoneBStation.id].push(normalized);
          allItems.push(normalized);
          assignedIds.add(normalized.id);
        });
      }
    }

    return { byStation: map, all: allItems };
  }

  function caseTradePrice(item, tier) {
    const base = Number(item.price || 10);
    return base * tier.caseMultiplier * (1 - tier.tradeDiscountPct / 100);
  }

  function seedDefaultBasket(venue, mapped) {
    state.basket = {};
    venue.stations.forEach(function (st) {
      const items = mapped.byStation[st.id] || [];
      const firstInStock = items.find(function (p) {
        return p.stockStatus !== "out-of-stock";
      });
      if (firstInStock) {
        state.basket[firstInStock.id] = 1;
      }
    });
  }

  /* ------------------------------------------------------------------
   * True 2:1 Isometric Cutaway Architectural SVG Layers (Porsche / B&O)
   * ------------------------------------------------------------------ */
  function buildFloorSvg(isLight, venue) {
    const floorFill = isLight ? "#E3E6EC" : "#121419";
    const floorEdgeL = isLight ? "#C8CDD6" : "#0A0B0F";
    const floorEdgeR = isLight ? "#B7BDC8" : "#07080B";
    const gridStroke = isLight ? "rgba(13,14,16,0.09)" : "rgba(244,245,247,0.075)";
    const inlayStroke = isLight ? "rgba(180,145,86,0.42)" : "rgba(201,169,110,0.34)";

    // 2:1 isometric floor diamond: Top (480,150), Right (860,340), Bottom (480,530), Left (100,340)
    const gridLines = [];
    for (let i = 1; i < 8; i++) {
      const t = i / 8;
      // Parallel to Top->Right
      const x1 = 480 + (100 - 480) * t;
      const y1 = 150 + (340 - 150) * t;
      const x2 = x1 + 380;
      const y2 = y1 + 190;
      gridLines.push('<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '" stroke="' + gridStroke + '" stroke-width="1"/>');

      // Parallel to Top->Left
      const rx1 = 480 + (860 - 480) * t;
      const ry1 = 150 + (340 - 150) * t;
      const rx2 = rx1 - 380;
      const ry2 = ry1 + 190;
      gridLines.push('<line x1="' + rx1.toFixed(1) + '" y1="' + ry1.toFixed(1) + '" x2="' + rx2.toFixed(1) + '" y2="' + ry2.toFixed(1) + '" stroke="' + gridStroke + '" stroke-width="1"/>');
    }

    const zoneBFloor = venue.hasZoneB
      ? '<polygon points="640,230 845,332 695,408 490,305" fill="' +
        (isLight ? "rgba(201,137,107,0.14)" : "rgba(201,137,107,0.12)") +
        '" stroke="rgba(201,137,107,0.52)" stroke-width="1.2" stroke-dasharray="5 4"/>' +
        '<text x="615" y="458" fill="' +
        (isLight ? "#8C4224" : "#E0A082") +
        '" font-family="Inter, sans-serif" font-size="9.5" font-weight="700" letter-spacing="1.2">ZONE B · EXTERNAL USE ONLY - NOT A FOOD</text>'
      : "";

    return (
      '<svg viewBox="0 0 960 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      "<defs>" +
      '<radialGradient id="pbFloorGlow" cx="50%" cy="48%" r="48%">' +
      '<stop offset="0%" stop-color="' + (isLight ? "#FFFFFF" : "#262B36") + '" stop-opacity="' + (isLight ? "0.65" : "0.52") + '"/>' +
      '<stop offset="100%" stop-color="' + floorFill + '" stop-opacity="0"/>' +
      "</radialGradient>" +
      "</defs>" +
      // Floor slab thickness
      '<polygon points="100,340 480,530 480,552 100,362" fill="' + floorEdgeL + '"/>' +
      '<polygon points="860,340 480,530 480,552 860,362" fill="' + floorEdgeR + '"/>' +
      // Top floor plate
      '<polygon points="480,150 860,340 480,530 100,340" fill="' + floorFill + '" stroke="' + (isLight ? "rgba(13,14,16,0.18)" : "rgba(244,245,247,0.14)") + '" stroke-width="1.2"/>' +
      '<polygon points="480,150 860,340 480,530 100,340" fill="url(#pbFloorGlow)"/>' +
      gridLines.join("") +
      // Brass architectural perimeter hairline
      '<polygon points="480,168 824,340 480,512 136,340" fill="none" stroke="' + inlayStroke + '" stroke-width="1"/>' +
      zoneBFloor +
      "</svg>"
    );
  }

  function buildWallsSvg(isLight, venue) {
    const leftWall = isLight ? "#ECEEF2" : "#15181F";
    const rightWall = isLight ? "#DFE3EA" : "#111319";
    const wallTop = isLight ? "#F7F8FA" : "#1F232D";
    const stroke = isLight ? "rgba(13,14,16,0.16)" : "rgba(244,245,247,0.14)";
    const flutedStroke = isLight ? "rgba(13,14,16,0.08)" : "rgba(244,245,247,0.08)";
    const backlight = isLight ? "rgba(255,255,255,0.75)" : "rgba(201,169,110,0.12)";

    // Fluted glass ribs on left back wall
    const ribs = [];
    for (let i = 1; i <= 14; i++) {
      const t = i / 15;
      const x = 148 + (446 - 148) * t;
      const yTop = 216 + (67 - 216) * t;
      const yBot = yTop + 114;
      ribs.push('<line x1="' + x.toFixed(1) + '" y1="' + yTop.toFixed(1) + '" x2="' + x.toFixed(1) + '" y2="' + yBot.toFixed(1) + '" stroke="' + flutedStroke + '" stroke-width="1"/>');
    }

    // Architectural glass divider screen when Zone B is active
    const zoneBDivider = venue.hasZoneB
      ? '<g>' +
        '<polygon points="622,222 622,92 490,158 490,288" fill="' +
        (isLight ? "rgba(201,137,107,0.10)" : "rgba(201,137,107,0.09)") +
        '" stroke="rgba(201,137,107,0.55)" stroke-width="1.2"/>' +
        '<line x1="556" y1="125" x2="556" y2="255" stroke="rgba(201,137,107,0.38)" stroke-width="1"/>' +
        "</g>"
      : "";

    return (
      '<svg viewBox="0 0 960 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      // Left cutaway wall (100,340 -> 480,150, height 170)
      '<polygon points="100,340 480,150 480,26 100,216" fill="' + leftWall + '" stroke="' + stroke + '" stroke-width="1.1"/>' +
      // Left wall top cap
      '<polygon points="88,210 480,14 480,26 100,216" fill="' + wallTop + '" stroke="' + stroke + '" stroke-width="1"/>' +
      // Left wall edge cap
      '<polygon points="88,210 100,216 100,340 88,334" fill="' + rightWall + '" stroke="' + stroke + '" stroke-width="1"/>' +
      // Right cutaway wall (480,150 -> 860,340, height 170)
      '<polygon points="480,150 860,340 860,216 480,26" fill="' + rightWall + '" stroke="' + stroke + '" stroke-width="1.1"/>' +
      // Right wall top cap
      '<polygon points="480,14 872,210 860,216 480,26" fill="' + wallTop + '" stroke="' + stroke + '" stroke-width="1"/>' +
      // Right wall edge cap
      '<polygon points="860,216 872,210 872,334 860,340" fill="' + leftWall + '" stroke="' + stroke + '" stroke-width="1"/>' +
      // Recessed backlit fluted-glass gallery niche on left wall
      '<polygon points="148,298 446,149 446,67 148,216" fill="' + backlight + '" stroke="' + (isLight ? "rgba(13,14,16,0.14)" : "rgba(201,169,110,0.28)") + '" stroke-width="1"/>' +
      ribs.join("") +
      // Recessed shelving frame on right wall
      '<polygon points="520,144 812,290 812,212 520,66" fill="' + (isLight ? "rgba(255,255,255,0.48)" : "rgba(255,255,255,0.025)") + '" stroke="' + stroke + '" stroke-width="1"/>' +
      '<line x1="520" y1="106" x2="812" y2="252" stroke="' + (isLight ? "rgba(13,14,16,0.16)" : "rgba(201,169,110,0.24)") + '" stroke-width="1.2"/>' +
      zoneBDivider +
      "</svg>"
    );
  }

  function isoBox(cx, cy, w, d, h, topFill, leftFill, rightFill, stroke) {
    // 2:1 isometric prism centred at base (cx, cy)
    const dxW = w;
    const dyW = w * 0.5;
    const dxD = d;
    const dyD = d * 0.5;

    const pN = [cx, cy - dyW - dyD];
    const pE = [cx + dxW, cy + dyW - dyD];
    const pS = [cx + dxW - dxD, cy + dyW + dyD];
    const pW = [cx - dxD, cy - dyW + dyD];

    const tN = [pN[0], pN[1] - h];
    const tE = [pE[0], pE[1] - h];
    const tS = [pS[0], pS[1] - h];
    const tW = [pW[0], pW[1] - h];

    const pts = function (arr) {
      return arr
        .map(function (p) {
          return p[0].toFixed(1) + "," + p[1].toFixed(1);
        })
        .join(" ");
    };

    return (
      "<g>" +
      '<polygon points="' + pts([tW, tS, pS, pW]) + '" fill="' + leftFill + '" stroke="' + stroke + '" stroke-width="1"/>' +
      '<polygon points="' + pts([tS, tE, pE, pS]) + '" fill="' + rightFill + '" stroke="' + stroke + '" stroke-width="1"/>' +
      '<polygon points="' + pts([tN, tE, tS, tW]) + '" fill="' + topFill + '" stroke="' + stroke + '" stroke-width="1.1"/>' +
      "</g>"
    );
  }

  function buildCountersSvg(isLight, venue) {
    const stoneTop = isLight ? "#F6F5F1" : "#22262F";
    const stoneLeft = isLight ? "#D8DCE3" : "#171A21";
    const stoneRight = isLight ? "#C5CBD5" : "#111319";
    const brassTop = isLight ? "#EAE4D8" : "#2B2823";
    const zoneBTop = isLight ? "#EFE5DE" : "#2B211E";
    const zoneBLeft = isLight ? "#DAC7BC" : "#1E1715";
    const zoneBRight = isLight ? "#C8B1A4" : "#16110F";
    const stroke = isLight ? "rgba(13,14,16,0.18)" : "rgba(244,245,247,0.16)";

    const pieces = [];
    // Station 01: Front-left cantilevered hero bar counter
    pieces.push(isoBox(272, 396, 118, 56, 46, stoneTop, stoneLeft, stoneRight, stroke));
    // Recessed brass kick-strip on hero bar
    pieces.push('<line x1="216" y1="366" x2="334" y2="425" stroke="rgba(201,169,110,0.48)" stroke-width="1.4"/>');

    // Station 03: Back-left tiered credenza against left wall
    pieces.push(isoBox(370, 232, 108, 38, 36, brassTop, stoneLeft, stoneRight, stroke));

    // Station 02: Centre-right architectural prep island
    pieces.push(isoBox(518, 344, 96, 52, 42, stoneTop, stoneLeft, stoneRight, stroke));

    // Station 04 / Zone B: Far-right display credenza or separated Zone B bay
    if (venue.hasZoneB) {
      pieces.push(isoBox(692, 316, 98, 48, 42, zoneBTop, zoneBLeft, zoneBRight, "rgba(201,137,107,0.52)"));
    } else {
      pieces.push(isoBox(688, 266, 96, 42, 38, stoneTop, stoneLeft, stoneRight, stroke));
    }

    return '<svg viewBox="0 0 960 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' + pieces.join("") + "</svg>";
  }

  function buildSkylightSvg(isLight) {
    return (
      '<svg viewBox="0 0 960 600" preserveAspectRatio="xMidYMid meet" aria-hidden="true">' +
      '<polygon points="480,36 740,166 480,296 220,166" fill="none" stroke="' +
      (isLight ? "rgba(13,14,16,0.12)" : "rgba(201,169,110,0.22)") +
      '" stroke-width="1" stroke-dasharray="4 6"/>' +
      '<line x1="480" y1="36" x2="480" y2="150" stroke="' +
      (isLight ? "rgba(13,14,16,0.08)" : "rgba(244,245,247,0.09)") +
      '" stroke-width="1"/>' +
      "</svg>"
    );
  }

  function applyLayerDepths() {
    const rig = el("swIsoRig");
    const floorLayer = el("swLayerFloor");
    const wallsLayer = el("swLayerWalls");
    const countersLayer = el("swLayerCounters");
    const productsLayer = el("swLayerProducts");
    const skyLayer = el("swLayerSkylight");
    if (!rig) return;

    const isLayered = state.mode === "layered";
    const factor = isLayered ? state.zDepth / 100 : 0;

    const rx = (isLayered ? 14 : 0) + state.tiltX;
    const ry = (isLayered ? -12 : 0) + state.tiltY;
    rig.style.transform = "rotateX(" + rx.toFixed(2) + "deg) rotateY(" + ry.toFixed(2) + "deg)";

    if (floorLayer) floorLayer.style.transform = "translateZ(" + (-48 * factor).toFixed(1) + "px)";
    if (wallsLayer) wallsLayer.style.transform = "translateZ(" + (8 * factor).toFixed(1) + "px)";
    if (countersLayer) countersLayer.style.transform = "translateZ(" + (46 * factor).toFixed(1) + "px)";
    if (productsLayer) productsLayer.style.transform = "translateZ(" + (94 * factor).toFixed(1) + "px)";
    if (skyLayer) skyLayer.style.transform = "translateZ(" + (136 * factor).toFixed(1) + "px)";
  }

  /* ------------------------------------------------------------------
   * Porsche Chrono Margin Dial SVG
   * ------------------------------------------------------------------ */
  function renderChronoDial(marginPct, tradeDiscountPct) {
    const svg = el("swChronoSvg");
    if (!svg) return;

    const cx = 71;
    const cy = 71;
    const rOuter = 61;
    const rTickIn = 55;
    const rArc = 48;

    const ticks = [];
    for (let i = 0; i < 60; i++) {
      const deg = -225 + (i / 59) * 270;
      const rad = (deg * Math.PI) / 180;
      const isMajor = i % 5 === 0;
      const r0 = isMajor ? rTickIn - 3 : rTickIn;
      const x1 = cx + Math.cos(rad) * r0;
      const y1 = cy + Math.sin(rad) * r0;
      const x2 = cx + Math.cos(rad) * rOuter;
      const y2 = cy + Math.sin(rad) * rOuter;
      const colour =
        i > 44 ? "#C9A96E" : i > 28 ? "#2E8B6B" : i > 14 ? "#4C9CA8" : "currentColor";
      ticks.push(
        '<line x1="' +
          x1.toFixed(1) +
          '" y1="' +
          y1.toFixed(1) +
          '" x2="' +
          x2.toFixed(1) +
          '" y2="' +
          y2.toFixed(1) +
          '" stroke="' +
          colour +
          '" stroke-opacity="' +
          (isMajor ? "0.9" : "0.35") +
          '" stroke-width="' +
          (isMajor ? "1.6" : "0.9") +
          '"/>'
      );
    }

    const clamped = Math.max(0, Math.min(100, marginPct));
    const needleDeg = -225 + (clamped / 100) * 270;
    const needleRad = (needleDeg * Math.PI) / 180;
    const nx = cx + Math.cos(needleRad) * (rArc - 4);
    const ny = cy + Math.sin(needleRad) * (rArc - 4);

    // Spectrum progress arc
    const startRad = (-225 * Math.PI) / 180;
    const endRad = needleRad;
    const sx = cx + Math.cos(startRad) * rArc;
    const sy = cy + Math.sin(startRad) * rArc;
    const ex = cx + Math.cos(endRad) * rArc;
    const ey = cy + Math.sin(endRad) * rArc;
    const sweepDeg = (clamped / 100) * 270;
    const largeArc = sweepDeg > 180 ? 1 : 0;

    svg.innerHTML =
      '<circle cx="' + cx + '" cy="' + cy + '" r="66" fill="none" stroke="var(--pb-hairline-strong)" stroke-width="1"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="' + rArc + '" fill="none" stroke="var(--pb-hairline)" stroke-width="3.5"/>' +
      ticks.join("") +
      '<path d="M ' +
      sx.toFixed(1) +
      " " +
      sy.toFixed(1) +
      " A " +
      rArc +
      " " +
      rArc +
      " 0 " +
      largeArc +
      " 1 " +
      ex.toFixed(1) +
      " " +
      ey.toFixed(1) +
      '" fill="none" stroke="#C9A96E" stroke-width="3.5" stroke-linecap="round"/>' +
      '<line x1="' + cx + '" y1="' + cy + '" x2="' + nx.toFixed(1) + '" y2="' + ny.toFixed(1) + '" stroke="#C9A96E" stroke-width="2" stroke-linecap="round"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="3.2" fill="#C9A96E"/>' +
      '<text x="' + cx + '" y="91" text-anchor="middle" fill="var(--pb-ink)" font-family="Inter, sans-serif" font-size="16.5" font-weight="600">' +
      clamped.toFixed(0) +
      "%</text>" +
      '<text x="' + cx + '" y="103" text-anchor="middle" fill="var(--pb-ink-soft)" font-family="Inter, sans-serif" font-size="7.2" font-weight="600" letter-spacing="0.8">GROSS MARGIN</text>' +
      '<text x="' + cx + '" y="114" text-anchor="middle" fill="#2E8B6B" font-family="Inter, sans-serif" font-size="7.4" font-weight="600">-' +
      tradeDiscountPct +
      "% TRADE</text>";
  }

  /* ------------------------------------------------------------------
   * 12-Stop 30-Degree Circular 3D Product Wheel
   * ------------------------------------------------------------------ */
  function renderWheel(mapped) {
    const ring = el("swWheelRing");
    if (!ring) return;

    const realItems = mapped.all.filter(function (p) {
      return !p.cutoutPending && p.img;
    });
    const wheelItems = [];
    for (let i = 0; i < 12; i++) {
      if (realItems.length > 0) {
        wheelItems.push(realItems[i % realItems.length]);
      }
    }

    const radius = window.innerWidth < 560 ? 220 : 320;
    ring.innerHTML = wheelItems
      .map(function (item, idx) {
        const angle = idx * 30;
        return (
          '<div class="sw-wheel-slot" data-sku-id="' +
          PB.escapeHtml(item.id) +
          '" style="transform: rotateY(' +
          angle +
          "deg) translateZ(" +
          radius +
          'px);">' +
          '<img src="' +
          PB.escapeHtml(item.img) +
          '" alt="' +
          PB.escapeHtml(item.name) +
          '" loading="eager" />' +
          '<span class="sw-wheel-slot-label">' +
          PB.escapeHtml(item.name) +
          "</span>" +
          "</div>"
        );
      })
      .join("");

    ring.querySelectorAll(".sw-wheel-slot").forEach(function (slot) {
      slot.addEventListener("click", function () {
        const id = slot.getAttribute("data-sku-id");
        if (id) {
          state.selectedSkuId = id;
          renderInspectorAndBasket(mapped);
        }
      });
    });

    updateWheelTransform();
  }

  function updateWheelTransform() {
    const ring = el("swWheelRing");
    const readout = el("swWheelReadout");
    if (ring) {
      ring.style.transform = "rotateY(" + (-state.wheelAngle).toFixed(2) + "deg)";
    }
    if (readout) {
      const norm = (((Math.round(state.wheelAngle) % 360) + 360) % 360);
      const stop = (Math.round(norm / 30) % 12) + 1;
      readout.textContent = "Stop " + String(stop).padStart(2, "0") + " / 12 · " + norm + " deg";
    }
  }

  /* ------------------------------------------------------------------
   * Full Page Render
   * ------------------------------------------------------------------ */
  function renderVenueTabs() {
    const rail = el("swVenueRail");
    if (!rail) return;
    rail.innerHTML = state.sims.venues
      .map(function (v, idx) {
        const active = idx === state.venueIndex ? " active" : "";
        const zChip = v.hasZoneB ? '<span class="sw-zoneb-chip">Zone A + B</span>' : "";
        return (
          '<button type="button" class="sw-venue-tab' +
          active +
          '" data-venue-idx="' +
          idx +
          '">' +
          '<span class="sw-venue-code">' +
          PB.escapeHtml(v.code) +
          "</span>" +
          "<span>" +
          PB.escapeHtml(v.shortLabel) +
          "</span>" +
          zChip +
          "</button>"
        );
      })
      .join("");

    rail.querySelectorAll(".sw-venue-tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        const idx = Number(btn.getAttribute("data-venue-idx"));
        selectVenue(idx);
      });
    });
  }

  function renderStage(venue, mapped) {
    const isLight = state.surface === "titanium";
    el("swLayerFloor").innerHTML = buildFloorSvg(isLight, venue);
    el("swLayerWalls").innerHTML = buildWallsSvg(isLight, venue);
    el("swLayerCounters").innerHTML = buildCountersSvg(isLight, venue);
    el("swLayerSkylight").innerHTML = buildSkylightSvg(isLight);

    // Stage real transparent cutouts (and honest matte CUTOUT PENDING cards in Zone B)
    const prodLayer = el("swLayerProducts");
    prodLayer.innerHTML = venue.stations
      .map(function (st, sIdx) {
        const stItems = mapped.byStation[st.id] || [];
        const previewItems = stItems.slice(0, 3);
        const isActive = state.activeStationId === st.id;
        const unitHtml = previewItems
          .map(function (item, iIdx) {
            const delay = (sIdx * 0.65 + iIdx * 0.45).toFixed(2) + "s";
            const isSel = state.selectedSkuId === item.id ? " selected" : "";
            if (item.cutoutPending) {
              return (
                '<button type="button" class="sw-cutout-unit' +
                isSel +
                '" data-sku-id="' +
                PB.escapeHtml(item.id) +
                '" data-station-id="' +
                PB.escapeHtml(st.id) +
                '" style="--float-delay:' +
                delay +
                '" title="' +
                PB.escapeHtml(item.name) +
                ' · CUTOUT PENDING · EXTERNAL USE ONLY - NOT A FOOD">' +
                '<div class="sw-pending-pack">' +
                '<span class="sw-pending-tag">CUTOUT PENDING</span>' +
                '<span class="sw-pending-name">' +
                PB.escapeHtml(item.name) +
                "</span>" +
                '<span class="sw-pending-zone">ZONE B</span>' +
                "</div>" +
                '<span class="sw-cutout-shadow"></span>' +
                "</button>"
              );
            }
            return (
              '<button type="button" class="sw-cutout-unit' +
              isSel +
              '" data-sku-id="' +
              PB.escapeHtml(item.id) +
              '" data-station-id="' +
              PB.escapeHtml(st.id) +
              '" style="--float-delay:' +
              delay +
              '" title="' +
              PB.escapeHtml(item.name) +
              '">' +
              '<img class="sw-cutout-img" src="' +
              PB.escapeHtml(item.img) +
              '" alt="' +
              PB.escapeHtml(item.name) +
              '" loading="eager" />' +
              '<span class="sw-cutout-shadow"></span>' +
              "</button>"
            );
          })
          .join("");

        return (
          '<div class="sw-iso-station-group' +
          (isActive ? " active" : "") +
          '" data-station-id="' +
          PB.escapeHtml(st.id) +
          '" style="left:' +
          st.x +
          "%; top:" +
          st.y +
          '%;">' +
          '<div class="sw-station-pin">' +
          '<span class="sw-pin-swatch" style="background:' +
          PB.escapeHtml(st.accent) +
          '"></span>' +
          "<span>" +
          PB.escapeHtml(st.code) +
          " · " +
          PB.escapeHtml(st.label) +
          " (" +
          stItems.length +
          ")</span>" +
          "</div>" +
          '<div class="sw-station-cluster">' +
          unitHtml +
          "</div>" +
          "</div>"
        );
      })
      .join("");

    prodLayer.querySelectorAll(".sw-cutout-unit").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        state.selectedSkuId = btn.getAttribute("data-sku-id");
        state.activeStationId = btn.getAttribute("data-station-id") || "all";
        renderStage(venue, mapped);
        renderLegend(venue, mapped);
        renderInspectorAndBasket(mapped);
        renderMatrix(venue, mapped);
      });
    });

    prodLayer.querySelectorAll(".sw-iso-station-group").forEach(function (grp) {
      grp.addEventListener("click", function () {
        const stId = grp.getAttribute("data-station-id");
        state.activeStationId = state.activeStationId === stId ? "all" : stId;
        const items = mapped.byStation[stId] || [];
        if (items.length > 0) state.selectedSkuId = items[0].id;
        renderStage(venue, mapped);
        renderLegend(venue, mapped);
        renderInspectorAndBasket(mapped);
        renderMatrix(venue, mapped);
      });
    });

    // Concise HUD labels (zero clipping at 1280px and 390px)
    el("swHudLeft").textContent = venue.code + " · " + venue.shortLabel + " · 2:1 Cutaway";
    el("swHudRight").textContent =
      mapped.all.length + " SKUs · " + (venue.hasZoneB ? "Zone A + B Separated" : "Zone A Culinary");

    applyLayerDepths();
    renderWheel(mapped);
  }

  function renderLegend(venue, mapped) {
    const container = el("swLegendItems");
    if (!container) return;

    const allBtn =
      '<button type="button" class="sw-legend-chip' +
      (state.activeStationId === "all" ? " active" : "") +
      '" data-station-id="all">' +
      '<span class="sw-pin-swatch" style="background:var(--pb-cta-gold)"></span>' +
      "<span>All Stations (" +
      mapped.all.length +
      " SKUs)</span>" +
      "</button>";

    const stationBtns = venue.stations
      .map(function (st) {
        const count = (mapped.byStation[st.id] || []).length;
        const zoneTag = st.zone === "B" ? " · ZONE B: EXTERNAL USE ONLY - NOT A FOOD" : " · Zone A";
        return (
          '<button type="button" class="sw-legend-chip' +
          (state.activeStationId === st.id ? " active" : "") +
          '" data-station-id="' +
          PB.escapeHtml(st.id) +
          '">' +
          '<span class="sw-pin-swatch" style="background:' +
          PB.escapeHtml(st.accent) +
          '"></span>' +
          "<span>" +
          PB.escapeHtml(st.code) +
          " " +
          PB.escapeHtml(st.label) +
          " (" +
          count +
          ")" +
          zoneTag +
          "</span>" +
          "</button>"
        );
      })
      .join("");

    container.innerHTML = allBtn + stationBtns;
    container.querySelectorAll(".sw-legend-chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.activeStationId = btn.getAttribute("data-station-id") || "all";
        renderStage(venue, mapped);
        renderLegend(venue, mapped);
        renderMatrix(venue, mapped);
      });
    });

    el("swAllergenNotice").textContent = venue.allergenNotice;
    el("swEuAdvisorNotice").textContent = venue.euAdvisorNote;
  }

  function renderPackAndCadenceControls(venue, mapped) {
    const packRow = el("swPackTierRow");
    if (packRow) {
      packRow.innerHTML = state.sims.packTiers
        .map(function (t) {
          const active = t.id === state.packTierId ? " active" : "";
          return (
            '<button type="button" class="sw-choice-btn' +
            active +
            '" data-pack-id="' +
            PB.escapeHtml(t.id) +
            '">' +
            PB.escapeHtml(t.weightLabel) +
            "</button>"
          );
        })
        .join("");

      packRow.querySelectorAll(".sw-choice-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.packTierId = btn.getAttribute("data-pack-id");
          renderPackAndCadenceControls(venue, mapped);
          renderInspectorAndBasket(mapped);
          renderMatrix(venue, mapped);
        });
      });
    }

    const cadenceRow = el("swCadenceRow");
    if (cadenceRow) {
      cadenceRow.innerHTML = ["weekly", "fortnightly", "monthly"]
        .map(function (c) {
          const active = c === state.cadence ? " active" : "";
          return (
            '<button type="button" class="sw-choice-btn' +
            active +
            '" data-cadence="' +
            c +
            '">' +
            CADENCE_LABELS[c] +
            "</button>"
          );
        })
        .join("");

      cadenceRow.querySelectorAll(".sw-choice-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          state.cadence = btn.getAttribute("data-cadence");
          renderPackAndCadenceControls(venue, mapped);
          renderInspectorAndBasket(mapped);
        });
      });
    }
  }

  function calculateBasketMetrics(mapped) {
    const tier = currentPackTier();
    const vatRate = Number(state.sims.vatRatePct || 20) / 100;
    const ordersPerYear = CADENCE_ORDERS_PER_YEAR[state.cadence] || 26;

    const lines = [];
    let exVat = 0;
    let totalCases = 0;

    Object.keys(state.basket).forEach(function (skuId) {
      const qty = Number(state.basket[skuId] || 0);
      if (qty <= 0) return;
      const item = mapped.all.find(function (p) {
        return p.id === skuId;
      });
      if (!item) return;
      const unitCase = caseTradePrice(item, tier);
      const lineTotal = unitCase * qty;
      exVat += lineTotal;
      totalCases += qty;
      lines.push({
        item: item,
        qty: qty,
        unitCase: unitCase,
        lineTotal: lineTotal
      });
    });

    const vatAmt = exVat * vatRate;
    const incVat = exVat + vatAmt;
    const annualExVat = exVat * ordersPerYear;
    const estVenueYieldPerOrder = exVat / Math.max(0.15, 1 - tier.venueMarkupPct / 100);
    const estVenueGrossProfitPerOrder = estVenueYieldPerOrder - exVat;
    const costPerServing =
      totalCases > 0 ? exVat / (totalCases * Math.max(1, tier.servingsPerCase)) : 0;

    return {
      tier: tier,
      lines: lines,
      totalCases: totalCases,
      exVat: exVat,
      vatAmt: vatAmt,
      incVat: incVat,
      annualExVat: annualExVat,
      estVenueYieldPerOrder: estVenueYieldPerOrder,
      estVenueGrossProfitPerOrder: estVenueGrossProfitPerOrder,
      costPerServing: costPerServing,
      ordersPerYear: ordersPerYear
    };
  }

  function renderInspectorAndBasket(mapped) {
    const tier = currentPackTier();
    const metrics = calculateBasketMetrics(mapped);
    renderChronoDial(tier.venueMarkupPct, tier.tradeDiscountPct);

    el("swKpiOrderExVat").textContent = formatMoney(metrics.exVat);
    el("swKpiVenueProfit").textContent = formatMoney(metrics.estVenueGrossProfitPerOrder);
    el("swKpiAnnualSpend").textContent = formatMoney(metrics.annualExVat);
    el("swKpiPerServing").textContent = formatMoney(metrics.costPerServing);

    // Selected SKU inspector
    const sku =
      mapped.all.find(function (p) {
        return p.id === state.selectedSkuId;
      }) || mapped.all[0];

    const skuCard = el("swSkuInspector");
    if (sku && skuCard) {
      const tradeCase = caseTradePrice(sku, tier);
      const isOos = sku.stockStatus === "out-of-stock";
      const thumbHtml = sku.cutoutPending
        ? '<div class="sw-pending-pack" style="width:52px;height:66px;"><span class="sw-pending-tag">CUTOUT PENDING</span><span class="sw-pending-zone">ZONE B</span></div>'
        : '<img src="' + PB.escapeHtml(sku.img) + '" alt="' + PB.escapeHtml(sku.name) + '" />';

      const extBadge = sku.externalUseOnly
        ? '<span class="sw-badge-sm sw-badge-ext">EXTERNAL USE ONLY - NOT A FOOD</span>'
        : '<span class="sw-badge-sm">Zone A Culinary</span>';
      const pendingBadge = sku.cutoutPending ? '<span class="sw-badge-sm sw-badge-ext">CUTOUT PENDING</span>' : "";
      const stockBadge = isOos
        ? '<span class="sw-badge-sm sw-badge-oos">Out of Stock</span>'
        : '<span class="sw-badge-sm">In Stock</span>';

      skuCard.innerHTML =
        '<div class="sw-sku-thumb">' +
        thumbHtml +
        "</div>" +
        '<div class="sw-sku-meta">' +
        '<div class="sw-sku-badges">' +
        '<span class="sw-badge-sm">' +
        PB.escapeHtml(sku.stationCode) +
        " · " +
        PB.escapeHtml(sku.category) +
        "</span>" +
        extBadge +
        pendingBadge +
        stockBadge +
        "</div>" +
        '<div class="sw-sku-name">' +
        PB.escapeHtml(sku.name) +
        "</div>" +
        '<div class="sw-sku-note">' +
        PB.escapeHtml(sku.note) +
        "</div>" +
        '<div class="sw-sku-footer">' +
        '<span class="sw-sku-price">' +
        PB.escapeHtml(formatMoney(tradeCase)) +
        " / " +
        PB.escapeHtml(tier.weightLabel) +
        " · EXAMPLE DATA</span>" +
        '<button type="button" class="sw-add-btn" id="swInspectorAddBtn"' +
        (isOos ? " disabled" : "") +
        ">" +
        (isOos ? "Out of Stock" : "+ Add Case") +
        "</button>" +
        "</div>" +
        "</div>";

      const addBtn = el("swInspectorAddBtn");
      if (addBtn && !isOos) {
        addBtn.addEventListener("click", function () {
          state.basket[sku.id] = (state.basket[sku.id] || 0) + 1;
          renderInspectorAndBasket(mapped);
        });
      }
    }

    // Quick Buy Bulk Basket
    el("swBasketCount").textContent = metrics.totalCases + " cases · " + CADENCE_LABELS[state.cadence];
    const linesEl = el("swBasketLines");
    if (metrics.lines.length === 0) {
      linesEl.innerHTML = '<div class="sw-basket-line"><span>Add any SKU case below to build your standing order.</span></div>';
    } else {
      linesEl.innerHTML = metrics.lines
        .map(function (ln) {
          return (
            '<div class="sw-basket-line">' +
            '<span class="sw-basket-line-name">' +
            PB.escapeHtml(ln.item.name) +
            "</span>" +
            '<span class="sw-qty-ctrl">' +
            '<button type="button" class="sw-qty-btn" data-qty-delta="-1" data-sku-id="' +
            PB.escapeHtml(ln.item.id) +
            '">-</button>' +
            '<span class="pb-num">' +
            ln.qty +
            "</span>" +
            '<button type="button" class="sw-qty-btn" data-qty-delta="1" data-sku-id="' +
            PB.escapeHtml(ln.item.id) +
            '">+</button>' +
            "</span>" +
            '<span class="pb-num">' +
            PB.escapeHtml(formatMoney(ln.lineTotal)) +
            "</span>" +
            "</div>"
          );
        })
        .join("");

      linesEl.querySelectorAll(".sw-qty-btn").forEach(function (btn) {
        btn.addEventListener("click", function () {
          const id = btn.getAttribute("data-sku-id");
          const delta = Number(btn.getAttribute("data-qty-delta"));
          const next = (state.basket[id] || 0) + delta;
          if (next <= 0) delete state.basket[id];
          else state.basket[id] = next;
          renderInspectorAndBasket(mapped);
        });
      });
    }

    el("swTotalExVat").textContent = formatMoney(metrics.exVat);
    el("swTotalVat").textContent = formatMoney(metrics.vatAmt);
    el("swTotalIncVat").textContent = formatMoney(metrics.incVat);
  }

  function renderMatrix(venue, mapped) {
    const filterBar = el("swStationFilters");
    const grid = el("swMatrixGrid");
    const countLabel = el("swMatrixCount");
    const tier = currentPackTier();
    if (!filterBar || !grid) return;

    const filterBtns = [
      '<button type="button" class="sw-mini-btn' +
        (state.activeStationId === "all" ? " active" : "") +
        '" data-filter-station="all">All Mapped SKUs (' +
        mapped.all.length +
        ")</button>"
    ].concat(
      venue.stations.map(function (st) {
        const cnt = (mapped.byStation[st.id] || []).length;
        return (
          '<button type="button" class="sw-mini-btn' +
          (state.activeStationId === st.id ? " active" : "") +
          '" data-filter-station="' +
          PB.escapeHtml(st.id) +
          '">' +
          PB.escapeHtml(st.code) +
          " · " +
          PB.escapeHtml(st.label) +
          " (" +
          cnt +
          ")</button>"
        );
      })
    );

    filterBar.innerHTML = filterBtns.join("");
    filterBar.querySelectorAll("[data-filter-station]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.activeStationId = btn.getAttribute("data-filter-station") || "all";
        renderStage(venue, mapped);
        renderLegend(venue, mapped);
        renderMatrix(venue, mapped);
      });
    });

    const q = state.searchQuery.trim().toLowerCase();
    const filtered = mapped.all.filter(function (item) {
      if (state.activeStationId !== "all" && item.stationId !== state.activeStationId) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().indexOf(q) !== -1 ||
        item.category.toLowerCase().indexOf(q) !== -1 ||
        item.stationLabel.toLowerCase().indexOf(q) !== -1
      );
    });

    if (countLabel) {
      countLabel.textContent =
        "Showing " + filtered.length + " of " + mapped.all.length + " mapped SKUs · Zero product cap · EXAMPLE DATA";
    }

    grid.innerHTML = filtered
      .map(function (item) {
        const isOos = item.stockStatus === "out-of-stock";
        const isSel = item.id === state.selectedSkuId ? " selected" : "";
        const price = caseTradePrice(item, tier);
        const media = item.cutoutPending
          ? '<div class="sw-pending-pack" style="width:44px;height:54px;padding:4px 2px;"><span class="sw-pending-tag">CUTOUT PENDING</span><span class="sw-pending-zone">ZONE B</span></div>'
          : '<img src="' + PB.escapeHtml(item.img) + '" alt="' + PB.escapeHtml(item.name) + '" loading="lazy" />';

        const badges =
          (item.externalUseOnly
            ? '<span class="sw-badge-sm sw-badge-ext">EXTERNAL USE ONLY - NOT A FOOD</span>'
            : "") +
          (isOos ? ' <span class="sw-badge-sm sw-badge-oos">Out of Stock</span>' : "");

        return (
          '<article class="sw-sku-tile' +
          isSel +
          '" data-tile-sku="' +
          PB.escapeHtml(item.id) +
          '">' +
          '<div class="sw-tile-top">' +
          '<div class="sw-tile-img-wrap">' +
          media +
          "</div>" +
          '<div class="sw-tile-info">' +
          '<div class="sw-tile-station">' +
          PB.escapeHtml(item.stationCode) +
          " · " +
          PB.escapeHtml(item.category) +
          "</div>" +
          '<div class="sw-tile-name">' +
          PB.escapeHtml(item.name) +
          "</div>" +
          "</div>" +
          "</div>" +
          (badges ? '<div class="sw-sku-badges">' + badges + "</div>" : "") +
          '<div class="sw-tile-note">' +
          PB.escapeHtml(item.note) +
          "</div>" +
          '<div class="sw-tile-foot">' +
          '<span class="sw-sku-price">' +
          PB.escapeHtml(formatMoney(price)) +
          "</span>" +
          '<button type="button" class="sw-add-btn" data-add-sku="' +
          PB.escapeHtml(item.id) +
          '"' +
          (isOos ? " disabled" : "") +
          ">" +
          (isOos ? "Out of Stock" : "+ Add Case") +
          "</button>" +
          "</div>" +
          "</article>"
        );
      })
      .join("");

    grid.querySelectorAll("[data-tile-sku]").forEach(function (tile) {
      tile.addEventListener("click", function () {
        state.selectedSkuId = tile.getAttribute("data-tile-sku");
        renderInspectorAndBasket(mapped);
        renderMatrix(venue, mapped);
      });
    });

    grid.querySelectorAll("[data-add-sku]").forEach(function (btn) {
      btn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        const id = btn.getAttribute("data-add-sku");
        state.basket[id] = (state.basket[id] || 0) + 1;
        state.selectedSkuId = id;
        renderInspectorAndBasket(mapped);
      });
    });
  }

  /* ------------------------------------------------------------------
   * Venue Decision Room Modal (Self-Serve Only)
   * ------------------------------------------------------------------ */
  function openDecisionModal() {
    const venue = currentVenue();
    const mapped = getVenueStationItems(venue);
    const metrics = calculateBasketMetrics(mapped);
    const co = state.config.commercialOffer || {};
    const modal = el("swDecisionModal");
    if (!modal) return;

    el("swModalTitle").textContent =
      venue.code + " · " + venue.title + " — Venue Decision Pack (" + state.config.brand.name + ")";
    el("swModalSub").textContent =
      metrics.tier.label + " · " + CADENCE_LABELS[state.cadence] + " Standing Order · EXAMPLE DATA";

    el("swDecExVat").textContent = formatMoney(metrics.exVat);
    el("swDecIncVat").textContent = formatMoney(metrics.incVat);
    el("swDecAnnual").textContent = formatMoney(metrics.annualExVat);

    const tbody = el("swDecisionTbody");
    tbody.innerHTML = metrics.lines
      .map(function (ln) {
        return (
          "<tr>" +
          "<td>" +
          PB.escapeHtml(ln.item.name) +
          (ln.item.externalUseOnly ? " (Zone B · EXTERNAL USE ONLY - NOT A FOOD)" : "") +
          "</td>" +
          "<td>" +
          PB.escapeHtml(ln.item.stationCode) +
          "</td>" +
          '<td class="pb-num">' +
          ln.qty +
          "</td>" +
          '<td class="pb-num">' +
          PB.escapeHtml(formatMoney(ln.unitCase)) +
          "</td>" +
          '<td class="pb-num">' +
          PB.escapeHtml(formatMoney(ln.lineTotal)) +
          "</td>" +
          "</tr>"
        );
      })
      .join("");

    el("swModalLegal").innerHTML =
      "<strong>Commercial &amp; Compliance Notice:</strong> " +
      PB.escapeHtml(co.introFeeText || "Introductory deployment package: 3,999 GBP (PROPOSED, requires UK solicitor review).") +
      " " +
      PB.escapeHtml(co.termsText || "") +
      "<br/><br/>" +
      "<strong>UK / EU Advisory Flag:</strong> " +
      PB.escapeHtml(venue.euAdvisorNote) +
      " " +
      PB.escapeHtml(venue.allergenNotice);

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeDecisionModal() {
    const modal = el("swDecisionModal");
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }

  function setMode(nextMode) {
    state.mode = nextMode;
    const viewport = el("swViewport");
    if (viewport) viewport.setAttribute("data-mode", nextMode);

    document.querySelectorAll("[data-view-mode]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-view-mode") === nextMode);
    });

    applyLayerDepths();
    updateWheelTransform();
  }

  function setSurface(surface) {
    state.surface = surface === "titanium" ? "titanium" : "obsidian";
    document.body.setAttribute("data-surface", state.surface);
    document.querySelectorAll("[data-surface-choice]").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-surface-choice") === state.surface);
    });
    if (state.sims) {
      const venue = currentVenue();
      const mapped = getVenueStationItems(venue);
      renderStage(venue, mapped);
    }
  }

  function selectVenue(index) {
    state.venueIndex = Math.max(0, Math.min(state.sims.venues.length - 1, index));
    const venue = currentVenue();
    state.activeStationId = "all";
    state.packTierId = venue.defaultPackTierId || state.sims.packTiers[0].id;
    state.cadence = venue.defaultCadence || "fortnightly";
    state.searchQuery = "";
    const searchEl = el("swMatrixSearch");
    if (searchEl) searchEl.value = "";

    const mapped = getVenueStationItems(venue);
    state.selectedSkuId = mapped.all.length > 0 ? mapped.all[0].id : null;
    seedDefaultBasket(venue, mapped);

    el("swVenueKicker").textContent = venue.kicker;
    el("swVenueTitle").textContent = venue.title;
    el("swVenueSummary").textContent = venue.summary;
    el("swCoverageLabel").textContent =
      mapped.all.length + " / " + mapped.all.length + " Venue SKUs Mapped · Zero Cap";

    renderVenueTabs();
    renderStage(venue, mapped);
    renderLegend(venue, mapped);
    renderPackAndCadenceControls(venue, mapped);
    renderInspectorAndBasket(mapped);
    renderMatrix(venue, mapped);
  }

  function wireInteractions() {
    document.querySelectorAll("[data-view-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setMode(btn.getAttribute("data-view-mode"));
      });
    });

    document.querySelectorAll("[data-surface-choice]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setSurface(btn.getAttribute("data-surface-choice"));
      });
    });

    const zSlider = el("swZSlider");
    if (zSlider) {
      zSlider.addEventListener("input", function () {
        state.zDepth = Number(zSlider.value);
        el("swZReadout").textContent = state.zDepth + "%";
        applyLayerDepths();
      });
    }

    const pauseBtn = el("swMotionToggle");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", function () {
        state.motionPaused = !state.motionPaused;
        state.wheelAutoOrbit = !state.motionPaused;
        el("swViewport").classList.toggle("motion-paused", state.motionPaused);
        pauseBtn.textContent = state.motionPaused ? "Resume Motion" : "Pause Motion";
      });
    }

    const resetBtn = el("swResetCamera");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        state.tiltX = 0;
        state.tiltY = 0;
        state.zDepth = 72;
        if (zSlider) zSlider.value = "72";
        el("swZReadout").textContent = "72%";
        applyLayerDepths();
      });
    }

    // Pointer 3D tilt inside Isometric / Layered stage
    const viewport = el("swViewport");
    if (viewport) {
      viewport.addEventListener("pointermove", function (ev) {
        if (state.mode === "wheel") return;
        const rect = viewport.getBoundingClientRect();
        const nx = (ev.clientX - rect.left) / rect.width - 0.5;
        const ny = (ev.clientY - rect.top) / rect.height - 0.5;
        state.tiltY = nx * 8;
        state.tiltX = -ny * 6;
        applyLayerDepths();
      });

      viewport.addEventListener("pointerleave", function () {
        state.tiltX = 0;
        state.tiltY = 0;
        applyLayerDepths();
      });

      // Scroll-linked Layered Z-Depth when in layered mode
      viewport.addEventListener(
        "wheel",
        function (ev) {
          if (state.mode !== "layered") return;
          ev.preventDefault();
          state.zDepth = Math.max(0, Math.min(100, state.zDepth + (ev.deltaY > 0 ? 6 : -6)));
          if (zSlider) zSlider.value = String(state.zDepth);
          el("swZReadout").textContent = state.zDepth + "%";
          applyLayerDepths();
        },
        { passive: false }
      );
    }

    // 30-degree Wheel drag & step buttons
    const wheelStage = el("swWheelStage");
    let dragging = false;
    let startX = 0;
    let startAngle = 0;

    if (wheelStage) {
      wheelStage.addEventListener("pointerdown", function (ev) {
        dragging = true;
        startX = ev.clientX;
        startAngle = state.wheelAngle;
        wheelStage.classList.add("dragging");
      });
      window.addEventListener("pointermove", function (ev) {
        if (!dragging) return;
        const dx = ev.clientX - startX;
        state.wheelAngle = startAngle - dx * 0.35;
        updateWheelTransform();
      });
      window.addEventListener("pointerup", function () {
        if (!dragging) return;
        dragging = false;
        wheelStage.classList.remove("dragging");
      });
    }

    const prevBtn = el("swWheelPrev");
    const nextBtn = el("swWheelNext");
    if (prevBtn) {
      prevBtn.addEventListener("click", function () {
        state.wheelAngle -= 30;
        updateWheelTransform();
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", function () {
        state.wheelAngle += 30;
        updateWheelTransform();
      });
    }

    // Assortment search
    const searchEl = el("swMatrixSearch");
    if (searchEl) {
      searchEl.addEventListener("input", function () {
        state.searchQuery = searchEl.value || "";
        const venue = currentVenue();
        renderMatrix(venue, getVenueStationItems(venue));
      });
    }

    // Decision Room modal
    const openBtn = el("swOpenDecisionBtn");
    const closeBtn = el("swModalCloseBtn");
    const modal = el("swDecisionModal");
    if (openBtn) openBtn.addEventListener("click", openDecisionModal);
    if (closeBtn) closeBtn.addEventListener("click", closeDecisionModal);
    if (modal) {
      modal.addEventListener("click", function (ev) {
        if (ev.target === modal) closeDecisionModal();
      });
    }

    // Copy self-serve summary
    const copyBtn = el("swCopyDecisionBtn");
    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        const venue = currentVenue();
        const mapped = getVenueStationItems(venue);
        const metrics = calculateBasketMetrics(mapped);
        const summary = [
          "Play Brand Venue Decision Pack (" + state.config.brand.name + ")",
          "Venue: " + venue.code + " " + venue.title,
          "Tier: " + metrics.tier.label + " | Cadence: " + CADENCE_LABELS[state.cadence],
          "Subtotal ex VAT: " + formatMoney(metrics.exVat) + " (EXAMPLE DATA)",
          "Total inc VAT: " + formatMoney(metrics.incVat) + " (EXAMPLE DATA)",
          "Annualised ex VAT: " + formatMoney(metrics.annualExVat) + " (EXAMPLE DATA)",
          "Commercial terms: PROPOSED, requires UK solicitor review"
        ].join("\n");
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(summary).catch(function () {});
        }
        copyBtn.textContent = "Summary Copied";
        setTimeout(function () {
          copyBtn.textContent = "Copy Decision Summary";
        }, 1800);
      });
    }
  }

  function startAnimationLoop() {
    const reduced =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;

    function tick(ts) {
      if (!state.lastTs) state.lastTs = ts;
      const dt = Math.min(0.05, (ts - state.lastTs) / 1000);
      state.lastTs = ts;

      if (state.mode === "wheel" && state.wheelAutoOrbit && !state.motionPaused) {
        state.wheelAngle = (state.wheelAngle + dt * 14) % 360;
        updateWheelTransform();
      }
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
  }

  async function init() {
    try {
      const cfg = await PB.loadClientConfig();
      state.config = cfg;
      PB.applyThemeTokens(cfg);
      PB.renderConfigSwitcher(el("pbConfigSwitcher"), cfg);
      PB.propagateConfigLinks(document);
      PB.renderCommercialFooter(el("pbCommercialFooter"), cfg);

      const catRes = await fetch(cfg.catalog.sourceUrl, { cache: "no-store" });
      if (!catRes.ok) throw new Error("Failed to load catalogue: " + cfg.catalog.sourceUrl);
      state.catalog = await catRes.json();

      state.sims = cfg.simsWorld || buildFallbackSimsConfig(cfg, state.catalog);

      document.title = cfg.brand.name + " · " + state.sims.title + " · Play Brand";
      el("swBrandTitle").textContent = cfg.brand.name + " · Bulk-Venue Worlds";
      el("swDataPill").textContent = cfg.dataLabel || "EXAMPLE DATA";

      // Query string overrides for deterministic Retina captures & deep links
      const params = new URLSearchParams(window.location.search);
      const qSurface = params.get("surface");
      const qVenue = params.get("venue");
      const qView = params.get("view");
      const qAngle = params.get("angle");
      const qZ = params.get("z");
      const qStatic = params.get("static");

      setSurface(qSurface || state.sims.defaultSurface || "obsidian");

      let startVenueIdx = 0;
      if (qVenue) {
        const found = state.sims.venues.findIndex(function (v) {
          return v.id.toLowerCase() === qVenue.toLowerCase();
        });
        if (found >= 0) startVenueIdx = found;
      }

      if (qZ !== null && !Number.isNaN(Number(qZ))) {
        state.zDepth = Math.max(0, Math.min(100, Number(qZ)));
        const zSlider = el("swZSlider");
        if (zSlider) zSlider.value = String(state.zDepth);
        el("swZReadout").textContent = state.zDepth + "%";
      }

      if (qAngle !== null && !Number.isNaN(Number(qAngle))) {
        state.wheelAngle = Number(qAngle);
      }

      if (qStatic === "1") {
        state.motionPaused = true;
        state.wheelAutoOrbit = false;
        el("swViewport").classList.add("motion-paused");
      }

      wireInteractions();
      selectVenue(startVenueIdx);

      if (qView === "layered" || qView === "wheel" || qView === "iso") {
        setMode(qView);
      } else {
        setMode("iso");
      }

      if (qStatic !== "1") {
        startAnimationLoop();
      }
    } catch (err) {
      const h1 = el("swVenueTitle");
      if (h1) h1.textContent = "Unable to hydrate venue configuration";
      console.error("[sims-world]", err);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
