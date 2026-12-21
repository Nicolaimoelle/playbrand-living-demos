/*!
 * Play Brand Staff Job Map & Order Celebration v1.0 (Staff/Owner App Only)
 * Lets craftsmen and staff plot completed jobs with their real company logo across Denmark
 * and fire a joyful screwdriver logo-salute strictly onto Danish land when a new order is won.
 */
(function () {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  // Verified land-only coordinates (% x, % y) matching publicassets/staff-map/dk-luxury-map.webp
  const DK_TOWNS = [
    { name: 'Aars', x: 37.5, y: 36.0 },
    { name: 'Farsø', x: 34.5, y: 38.5 },
    { name: 'Løgstør', x: 33.8, y: 34.0 },
    { name: 'Aalestrup', x: 37.8, y: 40.5 },
    { name: 'Aalborg', x: 42.5, y: 31.5 },
    { name: 'Hobro', x: 40.8, y: 42.5 },
    { name: 'Viborg', x: 36.2, y: 46.5 },
    { name: 'Holstebro', x: 29.0, y: 49.0 },
    { name: 'Randers', x: 42.5, y: 47.0 },
    { name: 'Herning', x: 32.5, y: 53.5 },
    { name: 'Silkeborg', x: 37.8, y: 53.0 },
    { name: 'Aarhus', x: 43.2, y: 54.5 },
    { name: 'Vejle', x: 37.5, y: 61.5 },
    { name: 'Esbjerg', x: 28.8, y: 65.5 },
    { name: 'Kolding', x: 37.0, y: 66.0 },
    { name: 'Odense', x: 46.8, y: 71.0 },
    { name: 'Roskilde', x: 63.0, y: 62.5 },
    { name: 'København', x: 67.2, y: 62.0 }
  ];

  // Strict Danish land-only landing points for the screwdriver celebration salute (zero ocean hits!)
  const LAND_POINTS = [
    [37.5, 36.0], [34.5, 38.5], [33.8, 34.0], [37.8, 40.5], [42.5, 31.5], [40.8, 42.5],
    [36.2, 46.5], [29.0, 49.0], [42.5, 47.0], [32.5, 53.5], [37.8, 53.0], [43.2, 54.5],
    [37.5, 61.5], [28.8, 65.5], [37.0, 66.0], [46.8, 71.0], [63.0, 62.5], [67.2, 62.0],
    [41.5, 25.5], [45.0, 22.0], [31.5, 38.0], [34.0, 58.0], [33.5, 73.0], [60.5, 68.0]
  ];

  function mount(host, opts) {
    if (!host) return;
    const cfg = Object.assign({
      siteId: 'sonhoej',
      shopName: 'SonHøj A/S',
      logoUrl: 'assets/staff-map/logo-mark.png',
      accent: '#D22020'
    }, opts || {});

    const storeKey = 'pb_staff_jobs_v1_' + cfg.siteId;
    const defaultPins = cfg.siteId === 'sonhoej'
      ? [
          { town: 'Aars', note: '15 rækkehuse · NordenLy', x: 37.5, y: 36.0 },
          { town: 'Aars', note: '1926 Villa renovering', x: 38.8, y: 37.2 },
          { town: 'Farsø', note: 'Tag & vinduer', x: 34.5, y: 38.5 },
          { town: 'Løgstør', note: 'Træterrasse & snedker', x: 33.8, y: 34.0 }
        ]
      : [{ town: 'Holstebro', note: 'Første opgave', x: 29.0, y: 49.0 }];

    let pins = defaultPins.slice();
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || 'null');
      if (Array.isArray(saved) && saved.length) pins = saved;
    } catch (e) {}

    const shadow = host.shadowRoot || host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .card {
          background: linear-gradient(160deg, #1A1B1E 0%, #121316 100%);
          color: #F6F4F0;
          border: 1px solid rgba(214, 188, 139, 0.28);
          border-radius: 20px;
          padding: 20px;
          box-shadow: 0 22px 46px rgba(0, 0, 0, 0.25);
        }
        .head {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          flex-wrap: wrap;
          margin-bottom: 14px;
        }
        .eyebrow {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: #E3B98A;
          margin-bottom: 4px;
        }
        h3 {
          font-family: "Fraunces", Georgia, serif;
          font-size: 22px;
          font-weight: 500;
          line-height: 1.15;
          color: #FFFFFF;
        }
        .counter {
          padding: 6px 12px;
          border-radius: 999px;
          background: rgba(210, 32, 32, 0.16);
          border: 1px solid rgba(210, 32, 32, 0.48);
          color: #FFB4B4;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
        }
        .grid {
          display: grid;
          grid-template-columns: 1.25fr 0.75fr;
          gap: 16px;
          align-items: stretch;
        }
        .map-stage {
          position: relative;
          width: 100%;
          aspect-ratio: 4 / 3;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #151618;
        }
        .map-bg {
          width: 100%;
          height: 100%;
          object-fit: cover;
          display: block;
          user-select: none;
          pointer-events: none;
        }
        .pin-layer, .fx-layer {
          position: absolute;
          inset: 0;
          pointer-events: none;
        }
        .pin {
          position: absolute;
          transform: translate(-50%, -50%);
          width: 24px;
          height: 24px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 2px solid ${cfg.accent};
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.48);
          display: grid;
          place-items: center;
          pointer-events: auto;
          cursor: pointer;
          transition: transform 0.18s ease;
        }
        .pin:hover { transform: translate(-50%, -50%) scale(1.22); z-index: 6; }
        .pin img { width: 16px; height: 16px; object-fit: contain; display: block; }
        .pin-tip {
          position: absolute;
          left: 10px;
          bottom: 10px;
          background: rgba(21, 22, 24, 0.88);
          backdrop-filter: blur(8px);
          border: 1px solid rgba(214, 188, 139, 0.35);
          color: #F6F4F0;
          font-size: 11.5px;
          padding: 5px 10px;
          border-radius: 999px;
          max-width: calc(100% - 20px);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .side {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 12px;
        }
        .hero-box {
          position: relative;
          border-radius: 16px;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.12);
          background: #151618;
          display: flex;
          flex-direction: column;
          align-items: center;
          padding: 12px;
          gap: 10px;
        }
        .craftsman {
          width: 112px;
          height: 112px;
          border-radius: 50%;
          object-fit: cover;
          border: 2px solid rgba(227, 185, 138, 0.55);
          transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .craftsman.kick { transform: scale(1.08) rotate(-5deg); }
        .btn-celebrate {
          width: 100%;
          padding: 11px 14px;
          border-radius: 999px;
          border: none;
          background: ${cfg.accent};
          color: #FFFFFF;
          font-family: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 10px 22px rgba(210, 32, 32, 0.35);
          transition: transform 0.16s ease, filter 0.16s ease;
        }
        .btn-celebrate:hover { filter: brightness(1.08); transform: translateY(-1px); }
        .btn-celebrate:active { transform: scale(0.97); }
        .add-form {
          display: flex;
          flex-direction: column;
          gap: 8px;
          background: rgba(255, 255, 255, 0.04);
          border: 1px solid rgba(255, 255, 255, 0.10);
          border-radius: 14px;
          padding: 12px;
        }
        .add-lbl { font-size: 10.5px; letter-spacing: 0.1em; text-transform: uppercase; color: #E3B98A; font-weight: 700; }
        select, input {
          width: 100%;
          padding: 8px 10px;
          border-radius: 10px;
          border: 1px solid rgba(255, 255, 255, 0.18);
          background: #151618;
          color: #FFFFFF;
          font-family: inherit;
          font-size: 12.5px;
          outline: none;
        }
        .btn-add {
          padding: 9px 12px;
          border-radius: 999px;
          border: 1px solid rgba(227, 185, 138, 0.45);
          background: rgba(227, 185, 138, 0.12);
          color: #F6E2C5;
          font-family: inherit;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
        }
        .burst-logo {
          position: absolute;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #FFFFFF;
          border: 1.5px solid ${cfg.accent};
          display: grid;
          place-items: center;
          transform: translate(-50%, -50%) scale(1.65);
          opacity: 1;
          box-shadow: 0 8px 18px rgba(0, 0, 0, 0.5);
          transition: left 0.85s cubic-bezier(0.22, 1, 0.36, 1), top 0.85s cubic-bezier(0.22, 1, 0.36, 1), transform 0.85s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.4s ease;
        }
        .burst-logo img { width: 15px; height: 15px; object-fit: contain; }
        .ring {
          position: absolute;
          width: 10px;
          height: 10px;
          border-radius: 50%;
          border: 2px solid #E3B98A;
          transform: translate(-50%, -50%) scale(0.5);
          opacity: 0.9;
          transition: transform 0.65s ease-out, opacity 0.65s ease-out;
        }
        @media (max-width: 720px) {
          .grid { grid-template-columns: 1fr; }
          .card { padding: 15px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .burst-logo, .craftsman, .ring { transition: none !important; }
        }
      </style>
      <div class="card">
        <div class="head">
          <div>
            <div class="eyebrow">Kun for holdet · ${cfg.shopName} Danmarkskort</div>
            <h3>Udførte opgaver &amp; ny-ordre fejring</h3>
          </div>
          <div class="counter" id="jobCounter"></div>
        </div>
        <div class="grid">
          <div class="map-stage" id="mapStage">
            <img class="map-bg" src="assets/staff-map/dk-luxury-map.webp" alt="Danmarkskort over udførte opgaver" />
            <div class="pin-layer" id="pinLayer"></div>
            <div class="fx-layer" id="fxLayer"></div>
            <div class="pin-tip" id="pinTip">Tryk på en nål — eller fyr skruetrækker-salutten af ved ny ordre</div>
          </div>
          <div class="side">
            <div class="hero-box">
              <img class="craftsman" id="craftsmanImg" src="assets/staff-map/craftsman-celebration.webp" alt="Håndværker med skruetrækker" />
              <button type="button" class="btn-celebrate" id="celebrateBtn">Fejr ny ordre! (Skruetrækker-salut)</button>
            </div>
            <div class="add-form">
              <div class="add-lbl">Sæt ny udført opgave på kortet</div>
              <select id="townSel">${DK_TOWNS.map((t) => `<option value="${t.name}">${t.name}</option>`).join('')}</select>
              <input type="text" id="jobNote" placeholder="F.eks. Nyt tag eller træterrasse" maxlength="44" />
              <button type="button" class="btn-add" id="addPinBtn">+ Plot ${cfg.shopName} logo på kortet</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const pinLayer = shadow.getElementById('pinLayer');
    const fxLayer = shadow.getElementById('fxLayer');
    const pinTip = shadow.getElementById('pinTip');
    const counter = shadow.getElementById('jobCounter');
    const craftsman = shadow.getElementById('craftsmanImg');

    function save() {
      try { localStorage.setItem(storeKey, JSON.stringify(pins)); } catch (e) {}
    }

    function renderPins() {
      pinLayer.innerHTML = '';
      counter.textContent = `${pins.length} opgaver på kortet`;
      pins.forEach((p) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = 'pin';
        el.style.left = p.x + '%';
        el.style.top = p.y + '%';
        el.title = `${p.town} · ${p.note}`;
        el.innerHTML = `<img src="${cfg.logoUrl}" alt="${cfg.shopName}" />`;
        el.addEventListener('click', () => {
          pinTip.textContent = `${p.town} — ${p.note}`;
        });
        pinLayer.appendChild(el);
      });
    }

    shadow.getElementById('addPinBtn').addEventListener('click', () => {
      const townName = shadow.getElementById('townSel').value;
      const town = DK_TOWNS.find((t) => t.name === townName) || DK_TOWNS[0];
      const note = shadow.getElementById('jobNote').value.trim() || 'Afleveret opgave';
      const jx = (Math.random() - 0.5) * 2.2;
      const jy = (Math.random() - 0.5) * 2.2;
      pins.push({ town: town.name, note, x: +(town.x + jx).toFixed(1), y: +(town.y + jy).toFixed(1) });
      save();
      renderPins();
      shadow.getElementById('jobNote').value = '';
      pinTip.textContent = `Plottet i ${town.name}: ${note}`;
    });

    shadow.getElementById('celebrateBtn').addEventListener('click', () => {
      craftsman.classList.add('kick');
      setTimeout(() => craftsman.classList.remove('kick'), 280);
      fxLayer.innerHTML = '';
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const targets = LAND_POINTS.slice().sort(() => Math.random() - 0.5).slice(0, 16);
      targets.forEach(([tx, ty], idx) => {
        const b = document.createElement('div');
        b.className = 'burst-logo';
        b.style.left = '86%';
        b.style.top = '78%';
        b.innerHTML = `<img src="${cfg.logoUrl}" alt="" />`;
        fxLayer.appendChild(b);
        setTimeout(() => {
          b.style.left = tx + '%';
          b.style.top = ty + '%';
          b.style.transform = 'translate(-50%, -50%) scale(0.85)';
          setTimeout(() => {
            const ring = document.createElement('div');
            ring.className = 'ring';
            ring.style.left = tx + '%';
            ring.style.top = ty + '%';
            fxLayer.appendChild(ring);
            requestAnimationFrame(() => {
              ring.style.transform = 'translate(-50%, -50%) scale(3.2)';
              ring.style.opacity = '0';
            });
            setTimeout(() => { b.style.opacity = '0'; }, reduced ? 1200 : 1800);
          }, reduced ? 0 : 750);
        }, reduced ? 0 : idx * 35);
      });
      pinTip.textContent = `Ny ordre fejret! ${cfg.shopName} breder sig over hele Danmark.`;
    });

    renderPins();
  }

  window.PlayBrandStaffJobMap = { mount };
})();
