/**
 * Play Brand — Config-Driven Regional Showcase Engine (gb.html & fireworks.html)
 * Hydrates 100% of branding, products, regions, assets, and currency from client_config.json.
 */
(async function () {
  "use strict";

  const PB = window.PBClientConfig;
  const Motion = window.PBMotion;
  const config = await PB.loadClientConfig();
  const currency = (config.locale && config.locale.currency) || "GBP";
  const dropCfg = config.regionalDrop;
  const PRODUCTS = dropCfg.products;
  const REGIONS = dropCfg.regions;

  const landRes = await fetch("assets/data/gb-land-pts.json", { cache: "no-cache" });
  const LAND_PTS = await landRes.json();

  PB.renderConfigSwitcher(document.getElementById("pbConfigSwitcher"), config);

  const defaultMode = document.body.dataset.defaultMode === "ny" ? "ny" : "xmas";
  const urlMode = new URLSearchParams(window.location.search).get("mode");
  let mode = (urlMode === "xmas" || urlMode === "val" || urlMode === "ny") ? urlMode : defaultMode;

  document.title = config.brand.name + " · Regional Seasonal Showcase · Play Brand";
  document.getElementById("editionLbl").textContent = dropCfg.editionLabel;
  document.getElementById("hudBrand").textContent = config.brand.name;

  const ukMapImg = new Image(); ukMapImg.src = dropCfg.mapImg;
  const santaImg = new Image(); santaImg.src = dropCfg.santaImg;
  const bowImg = new Image(); bowImg.src = dropCfg.bowImg;
  const batteryImg = new Image(); batteryImg.src = dropCfg.batteryImg;
  const prodImgs = PRODUCTS.map((p) => { const im = new Image(); im.src = p.img; return im; });

  const canvas = document.getElementById("gb");
  const ctx = canvas.getContext("2d");
  const stage = document.getElementById("stage");
  let W = 406, H = 640, DPR = Math.min(2, window.devicePixelRatio || 1);
  let mapBox = { x: 0, y: 0, w: 406, h: 540 };

  function resize() {
    const r = stage.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const availH = H - 84, availW = W;
    const aspect = 864 / 1152;
    let mw = availW, mh = mw / aspect;
    if (mh > availH) { mh = availH; mw = mh * aspect; }
    mapBox = { x: (W - mw) / 2, y: 46 + (availH - mh) / 2, w: mw, h: mh };
  }
  resize();
  window.addEventListener("resize", resize);

  function mapPt(nx, ny) { return [mapBox.x + nx * mapBox.w, mapBox.y + ny * mapBox.h]; }

  let regionIdx = 0, regionTimer = 0;
  let totalDelivered = dropCfg.initialDeliveredCount || 1500;
  let caughtCount = 0, caughtValue = 0;

  document.getElementById("caughtLabel").textContent = "0 items (" + PB.formatMoney(0, currency) + ")";

  function syncModeUI() {
    document.querySelectorAll("#modeSeg button").forEach((b) => {
      b.classList.toggle("on", b.dataset.mode === mode);
    });
    const mSpec = dropCfg.modes[mode];
    document.getElementById("badgeKicker").textContent = mSpec.badgeKicker;
    if (mode === "xmas") {
      document.getElementById("activeRegionName").textContent = REGIONS[regionIdx].name;
    } else if (mode === "val") {
      document.getElementById("activeRegionName").textContent = mSpec.badgeSub || REGIONS[regionIdx].name;
    } else {
      document.getElementById("activeRegionName").textContent = "Arriving in " + REGIONS[regionIdx].short;
    }
    document.getElementById("bottomHint").textContent = mSpec.hint;
    document.getElementById("actionBtn").textContent = mSpec.cta;
  }

  function renderRegionTabs() {
    const el = document.getElementById("regionTabs");
    el.innerHTML = REGIONS.map((r, i) =>
      '<button type="button" class="rbtn ' + (i === regionIdx ? "on" : "") + '" data-ri="' + i + '">' + PB.escapeHtml(r.short) + "</button>"
    ).join("");
    el.querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        regionIdx = Number(b.dataset.ri); regionTimer = 0;
        syncModeUI(); renderRegionTabs();
        const pt = mapPt(REGIONS[regionIdx].nx, REGIONS[regionIdx].ny);
        if (mode === "val") fireCupidArrow(pt[0], pt[1]);
        else if (mode === "ny") launchNyRocket(pt[0], pt[1]);
        else triggerRegionDrop(14);
      };
    });
  }
  renderRegionTabs();
  syncModeUI();

  function showToast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg; t.style.display = "block";
    clearTimeout(window._t);
    window._t = setTimeout(() => { t.style.display = "none"; }, 2000);
  }

  let santaAngle = 0, santaX = W * 0.5, santaY = H * 0.45, santaVx = 1, santaVy = 0;
  let falling = [], landed = [], ripples = [], stardust = [], arrows = [], nyRockets = [], sparks = [];
  let bowPull = null;

  function randomPointInRegion(reg, mult) {
    const m = mult || 1.0;
    const rx = reg.rx * m * 1.25, ry = reg.ry * m * 1.25;
    const matches = LAND_PTS.filter((pt) => {
      const dx = (pt[0] - reg.nx) / rx, dy = (pt[1] - reg.ny) / ry;
      return dx * dx + dy * dy <= 1.0;
    });
    const pool = matches.length ? matches : LAND_PTS;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    return mapPt(pick[0], pick[1]);
  }

  function randomLandNearPixel(px, py, maxRadNorm) {
    const rad = maxRadNorm || 0.16;
    const cnx = (px - mapBox.x) / mapBox.w;
    const cny = (py - mapBox.y) / mapBox.h;
    const near = LAND_PTS.filter((pt) => Math.hypot(pt[0] - cnx, pt[1] - cny) <= rad);
    if (near.length >= 6) {
      const pick = near[Math.floor(Math.random() * near.length)];
      return mapPt(pick[0], pick[1]);
    }
    const sorted = LAND_PTS.map((p) => [p, (p[0] - cnx) ** 2 + (p[1] - cny) ** 2]).sort((a, b) => a[1] - b[1]);
    const pick = sorted[Math.floor(Math.random() * Math.min(18, sorted.length))][0];
    return mapPt(pick[0], pick[1]);
  }

  function spawnDropToMap(sx, sy, tx, ty, catchable) {
    const canCatch = catchable !== false;
    falling.push({
      pi: Math.floor(Math.random() * PRODUCTS.length),
      sx, sy, tx, ty,
      t: 0, dur: canCatch ? (82 + Math.random() * 28) : (64 + Math.random() * 26),
      startSize: canCatch ? 56 : 30,
      endSize: canCatch ? 15 : 9,
      arcH: canCatch ? (28 + Math.random() * 24) : (18 + Math.random() * 18),
      catchable: canCatch,
      rot: (Math.random() - 0.5) * 0.45,
      vrot: (Math.random() - 0.5) * 0.035,
      curX: sx, curY: sy, curSz: canCatch ? 56 : 30
    });
    totalDelivered += canCatch ? 3 : 2;
  }

  function triggerRegionDrop(count) {
    const reg = REGIONS[regionIdx];
    for (let i = 0; i < count; i++) {
      const pt = randomPointInRegion(reg, 1.35);
      spawnDropToMap(santaX, santaY, pt[0], pt[1], i < 8);
    }
    showToast("Dropping onto " + reg.short);
  }

  function getBowAnchor() { return [W * 0.5, H - 146]; }
  function getBatteryAnchor() { return [W * 0.5, H - 116]; }

  function fireCupidArrow(tx, ty) {
    const anchor = getBowAnchor();
    arrows.push({ sx: anchor[0], sy: anchor[1], x: anchor[0], y: anchor[1], tx, ty, t: 0, dur: 22 });
  }

  function launchNyRocket(tx, ty) {
    const anchor = getBatteryAnchor();
    const sx = anchor[0] + (Math.random() - 0.5) * 26;
    const sy = anchor[1] - 34;
    ripples.push({ x: sx, y: sy, r: 4, maxR: 28, a: 1, col: "201,169,110" });
    for (let i = 0; i < 10; i++) {
      sparks.push({ x: sx, y: sy, px: sx, py: sy, vx: (Math.random() - 0.5) * 2.4, vy: -2.2 - Math.random() * 2.8, life: 0.9, col: "#E5D3B3" });
    }
    nyRockets.push({ sx, sy, x: sx, y: sy, tx, ty, t: 0, dur: 46, trail: [] });
  }

  function burstToMap(x, y, isVal) {
    ripples.push({ x, y, r: 8, maxR: 72, a: 1, col: isVal ? "229,182,196" : "201,169,110" });
    for (let i = 0; i < 38; i++) {
      const a = (i / 38) * Math.PI * 2 + Math.random() * 0.15;
      const sp = 1.4 + Math.random() * 4.0;
      sparks.push({
        x, y, px: x, py: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 1, col: isVal ? (i % 2 ? "#E5B6C4" : "#C9A96E") : (i % 2 ? "#F4F5F7" : "#C9A96E")
      });
    }
    for (let i = 0; i < 24; i++) {
      const pt = randomLandNearPixel(x, y, 0.18);
      spawnDropToMap(x, y - 24, pt[0], pt[1], i < 10);
    }
    totalDelivered += 120;
    showToast(isVal ? "Arrow burst · Gifts landing across GB" : "Salvo burst · Products arriving across GB");
  }

  document.getElementById("actionBtn").onclick = () => {
    const reg = REGIONS[regionIdx];
    if (mode === "xmas") triggerRegionDrop(18);
    else if (mode === "val") {
      const pt = randomPointInRegion(reg, 0.8);
      fireCupidArrow(pt[0], pt[1]);
    } else {
      for (let i = 0; i < 3; i++) {
        const pt = randomPointInRegion(REGIONS[(regionIdx + i) % REGIONS.length], 0.9);
        setTimeout(() => launchNyRocket(pt[0], pt[1]), i * 180);
      }
    }
  };

  canvas.addEventListener("pointerdown", (e) => {
    const r = canvas.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    for (let i = falling.length - 1; i >= 0; i--) {
      const d = falling[i];
      if (d.catchable && Math.hypot(mx - d.curX, my - d.curY) < Math.max(26, d.curSz * 0.7)) {
        const p = PRODUCTS[d.pi];
        const prevVal = caughtValue;
        caughtCount += 1; caughtValue += p.price;
        const caughtEl = document.getElementById("caughtLabel");
        if (Motion) {
          Motion.animateMoney(caughtEl, caughtValue, currency, {
            from: prevVal,
            prefix: caughtCount + " items (",
            suffix: ")"
          });
        } else {
          caughtEl.textContent = caughtCount + " items (" + PB.formatMoney(caughtValue, currency) + ")";
        }
        showToast("Caught " + p.name + " (" + PB.formatMoney(p.price, currency) + ")");
        ripples.push({ x: d.curX, y: d.curY, r: 5, maxR: 34, a: 1, col: "201,169,110" });
        falling.splice(i, 1);
        return;
      }
    }
    if (mode === "val") {
      const anchor = getBowAnchor();
      if (Math.hypot(mx - anchor[0], my - anchor[1]) < 88) {
        bowPull = { x: mx, y: my };
        try { canvas.setPointerCapture(e.pointerId); } catch {}
      } else fireCupidArrow(mx, my);
    } else if (mode === "ny") {
      launchNyRocket(mx, Math.min(my, H - 180));
    } else {
      for (let i = 0; i < 10; i++) {
        const pt = randomLandNearPixel(mx, my, 0.12);
        spawnDropToMap(santaX, santaY, pt[0], pt[1], i < 4);
      }
    }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (mode !== "val" || !bowPull) return;
    const r = canvas.getBoundingClientRect();
    bowPull = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  canvas.addEventListener("pointerup", () => {
    if (mode !== "val" || !bowPull) return;
    const anchor = getBowAnchor();
    const dx = anchor[0] - bowPull.x, dy = anchor[1] - bowPull.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 14) {
      const ang = Math.atan2(dy, dx);
      const tx = Math.max(30, Math.min(W - 30, anchor[0] + Math.cos(ang) * Math.min(74, dist) * 5.2));
      const ty = Math.max(76, Math.min(H - 130, anchor[1] + Math.sin(ang) * Math.min(74, dist) * 5.2));
      fireCupidArrow(tx, ty);
    }
    bowPull = null;
  });

  document.getElementById("modeSeg").onclick = (e) => {
    const b = e.target.closest("button"); if (!b || b.dataset.mode === mode) return;
    const switchMode = () => {
      mode = b.dataset.mode;
      syncModeUI();
      const pt = mapPt(REGIONS[regionIdx].nx, REGIONS[regionIdx].ny);
      if (mode === "val") fireCupidArrow(pt[0], pt[1]);
      else if (mode === "ny") launchNyRocket(pt[0], pt[1]);
    };
    if (Motion) Motion.transitionView(switchMode, { target: stage });
    else switchMode();
  };

  let frame = 0;
  function loop() {
    frame++;
    ctx.fillStyle = "#0D0E10";
    ctx.fillRect(0, 0, W, H);

    if (ukMapImg.complete && ukMapImg.naturalWidth) {
      ctx.drawImage(ukMapImg, mapBox.x, mapBox.y, mapBox.w, mapBox.h);
    }

    const reg = REGIONS[regionIdx];
    const rPt = mapPt(reg.nx, reg.ny);
    regionTimer++;
    if (regionTimer > 440) {
      regionTimer = 0;
      regionIdx = (regionIdx + 1) % REGIONS.length;
      syncModeUI(); renderRegionTabs();
    }

    for (let i = landed.length - 1; i >= 0; i--) {
      const ld = landed[i];
      ld.age++;
      const a = ld.age > 240 ? Math.max(0, 1 - (ld.age - 240) / 60) : 0.88;
      if (a <= 0) { landed.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = "rgba(201,169,110,0.75)";
      ctx.beginPath(); ctx.arc(ld.x, ld.y + 4, 2.5, 0, Math.PI * 2); ctx.fill();
      const im = prodImgs[ld.pi];
      if (im && im.complete) ctx.drawImage(im, ld.x - ld.sz / 2, ld.y - ld.sz / 2, ld.sz, ld.sz);
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = ripples.length - 1; i >= 0; i--) {
      const rp = ripples[i];
      rp.r += (rp.maxR - rp.r) * 0.14; rp.a -= 0.032;
      if (rp.a <= 0) { ripples.splice(i, 1); continue; }
      ctx.strokeStyle = "rgba(" + rp.col + "," + (rp.a * 0.85).toFixed(2) + ")";
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();

    if (mode === "xmas") {
      santaAngle += 0.016;
      const tx = Math.max(78, Math.min(W - 78, rPt[0] + Math.sin(santaAngle) * Math.min(108, W * 0.26)));
      const ty = Math.max(106, Math.min(H - 140, rPt[1] + Math.sin(santaAngle * 2) * 42 - 22));
      const dx = tx - santaX, dy = ty - santaY;
      santaX += dx * 0.05; santaY += dy * 0.05;
      santaVx = dx; santaVy = dy;
      stardust.push({ x: santaX - Math.sign(santaVx || 1) * 44, y: santaY + 8, vx: (Math.random() - 0.5) * 0.5, vy: 0.3, life: 1, r: 2 });
      if (frame % 9 === 0 && falling.length < 95) {
        const pt = randomPointInRegion(reg, 1.3);
        spawnDropToMap(santaX, santaY, pt[0], pt[1], frame % 18 === 0);
      }
    } else if (mode === "ny") {
      if (frame % 62 === 0 && nyRockets.length < 3) {
        const pt = randomPointInRegion(reg, 0.9);
        launchNyRocket(pt[0], pt[1]);
      }
    }

    if (frame % 6 === 0) {
      document.getElementById("dropCounter").textContent =
        "Delivered: " + totalDelivered.toLocaleString("en-GB") + " · EXAMPLE DATA";
    }

    for (let i = falling.length - 1; i >= 0; i--) {
      const d = falling[i];
      d.t++;
      const p = Math.min(1, d.t / d.dur);
      const ease = 1 - Math.pow(1 - p, 2);
      const gx = d.sx + (d.tx - d.sx) * ease;
      const gy = d.sy + (d.ty - d.sy) * ease;
      const z = Math.max(0, (1 - p) * (1 - p) + Math.sin(p * Math.PI) * 0.28);
      const drawY = gy - z * d.arcH;
      const sz = d.endSize + (d.startSize - d.endSize) * Math.min(1, z * 0.95);
      d.curX = gx; d.curY = drawY; d.curSz = sz;
      d.rot += d.vrot * (1 - p * 0.7);

      if (p >= 1) {
        if (ripples.length < 40) ripples.push({ x: d.tx, y: d.ty, r: 3, maxR: d.catchable ? 24 : 14, a: 0.9, col: "201,169,110" });
        landed.push({ pi: d.pi, x: d.tx, y: d.ty, sz: d.endSize, age: 0 });
        if (landed.length > 85) landed.shift();
        falling.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.fillStyle = "rgba(0,0,0," + (0.42 * (1 - z * 0.5)).toFixed(2) + ")";
      ctx.beginPath();
      ctx.ellipse(gx, gy + 3, sz * 0.34, sz * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      const im = prodImgs[d.pi];
      if (im && im.complete) {
        ctx.translate(gx, drawY);
        ctx.rotate(d.rot);
        ctx.drawImage(im, -sz / 2, -sz / 2, sz, sz);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = stardust.length - 1; i >= 0; i--) {
      const s = stardust[i]; s.x += s.vx; s.y += s.vy; s.life -= 0.03;
      if (s.life <= 0) { stardust.splice(i, 1); continue; }
      ctx.fillStyle = "rgba(201,169,110," + s.life.toFixed(2) + ")";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i]; sp.px = sp.x; sp.py = sp.y;
      sp.x += sp.vx; sp.y += sp.vy; sp.vx *= 0.96; sp.vy = sp.vy * 0.96 + 0.05; sp.life -= 0.022;
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = sp.life; ctx.strokeStyle = sp.col; ctx.lineWidth = 2; ctx.lineCap = "round";
      ctx.beginPath(); ctx.moveTo(sp.px, sp.py); ctx.lineTo(sp.x, sp.y); ctx.stroke();
    }
    ctx.restore();

    if (mode === "xmas") {
      if (santaImg.complete && santaImg.naturalWidth) {
        ctx.save();
        ctx.translate(santaX, santaY);
        const left = santaVx < -0.15;
        const tilt = Math.max(-0.2, Math.min(0.2, santaVy * 0.015));
        ctx.scale(left ? -1 : 1, 1);
        ctx.rotate(left ? -tilt : tilt);
        const sw = 180, sh = sw * (santaImg.naturalHeight / santaImg.naturalWidth);
        ctx.drawImage(santaImg, -sw / 2, -sh / 2, sw, sh);
        ctx.restore();
      }
    } else if (mode === "val") {
      for (let i = arrows.length - 1; i >= 0; i--) {
        const ar = arrows[i]; ar.t++; const p = ar.t / ar.dur;
        ar.x = ar.sx + (ar.tx - ar.sx) * p; ar.y = ar.sy + (ar.ty - ar.sy) * p;
        const ang = Math.atan2(ar.ty - ar.sy, ar.tx - ar.sx);
        ctx.save(); ctx.translate(ar.x, ar.y); ctx.rotate(ang);
        ctx.strokeStyle = "#C9A96E"; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = "#E5B6C4"; ctx.beginPath(); ctx.arc(15, 0, 4, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        if (p >= 1) { burstToMap(ar.tx, ar.ty, true); arrows.splice(i, 1); }
      }
      const anchor = getBowAnchor();
      let aimAng = -Math.PI / 2, pullDist = 0;
      if (bowPull) {
        const dx = anchor[0] - bowPull.x, dy = anchor[1] - bowPull.y;
        pullDist = Math.min(72, Math.hypot(dx, dy));
        if (pullDist > 8) {
          aimAng = Math.atan2(dy, dx);
          const tx = anchor[0] + Math.cos(aimAng) * pullDist * 5.2, ty = anchor[1] + Math.sin(aimAng) * pullDist * 5.2;
          ctx.save(); ctx.setLineDash([4, 7]); ctx.strokeStyle = "rgba(229,182,196,0.8)"; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(anchor[0], anchor[1]); ctx.lineTo(tx, ty); ctx.stroke();
          ctx.setLineDash([]); ctx.beginPath(); ctx.arc(tx, ty, 9, 0, Math.PI * 2);
          ctx.strokeStyle = "#E5B6C4"; ctx.lineWidth = 1.5; ctx.stroke();
          ctx.restore();
        }
      }
      if (bowImg.complete && bowImg.naturalWidth) {
        ctx.save(); ctx.translate(anchor[0], anchor[1] + pullDist * 0.16); ctx.rotate(aimAng + Math.PI / 2);
        const bw = 128, bh = bw * (bowImg.naturalHeight / bowImg.naturalWidth);
        ctx.drawImage(bowImg, -bw / 2, -bh / 2, bw, bh); ctx.restore();
      }
    } else {
      ctx.save(); ctx.globalCompositeOperation = "lighter";
      for (let i = nyRockets.length - 1; i >= 0; i--) {
        const rk = nyRockets[i]; rk.t++; const p = rk.t / rk.dur;
        const ease = 1 - Math.pow(1 - p, 2);
        rk.x = rk.sx + (rk.tx - rk.sx) * p; rk.y = rk.sy + (rk.ty - rk.sy) * ease;
        rk.trail.push({ x: rk.x, y: rk.y });
        if (rk.trail.length > 14) rk.trail.shift();
        for (let j = 1; j < rk.trail.length; j++) {
          const a = j / rk.trail.length;
          ctx.strokeStyle = "rgba(229,211,179," + (a * 0.9).toFixed(2) + ")";
          ctx.lineWidth = 1.6 + a * 2.4;
          ctx.beginPath(); ctx.moveTo(rk.trail[j - 1].x, rk.trail[j - 1].y); ctx.lineTo(rk.trail[j].x, rk.trail[j].y); ctx.stroke();
        }
        ctx.fillStyle = "#F4F5F7";
        ctx.beginPath(); ctx.arc(rk.x, rk.y, 4, 0, Math.PI * 2); ctx.fill();
        if (p >= 1) { burstToMap(rk.tx, rk.ty, false); nyRockets.splice(i, 1); }
      }
      ctx.restore();

      if (batteryImg.complete && batteryImg.naturalWidth) {
        const anchor = getBatteryAnchor();
        const bw = 70, bh = bw * (batteryImg.naturalHeight / batteryImg.naturalWidth);
        ctx.drawImage(batteryImg, anchor[0] - bw / 2, anchor[1] - bh / 2, bw, bh);
      }
    }

    requestAnimationFrame(loop);
  }

  if (mode === "ny") {
    setTimeout(() => {
      const pt = mapPt(REGIONS[0].nx, REGIONS[0].ny);
      launchNyRocket(pt[0], pt[1]);
    }, 250);
  }
  requestAnimationFrame(loop);

  document.getElementById("devSeg").onclick = (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const switchDev = () => {
      document.querySelectorAll("#devSeg button").forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      document.getElementById("shell").className = "shell " + (b.dataset.dev === "mobile" ? "" : b.dataset.dev);
      setTimeout(resize, 300);
    };
    if (Motion) Motion.transitionView(switchDev, { target: document.getElementById("shell") });
    else switchDev();
  };

  PB.propagateConfigLinks(document);
})();
