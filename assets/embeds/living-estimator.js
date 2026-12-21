/*!
 * Play Brand Living Estimator v1.0 (Shadow DOM 30-Second Price & Scope Estimator)
 * Solves phone-tag and unqualified quote visits for Danish trades, auto, salons, and home services.
 * Zero CSS leakage. Excludes checkout/cart paths. Respects prefers-reduced-motion.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  const PRESETS = {
    toemrer: {
      title: "30-sekunders prisoverslag",
      eyebrow: "Tømrer & Snedker · Vejledende inkl. moms",
      unit: "m²",
      minVal: 8,
      maxVal: 80,
      step: 2,
      defaultVal: 24,
      jobs: [
        { id: "terrasse", name: "Træterrasse (hårdttræ / trykimpr.)", base: 4500, perUnit: 1150, days: "2–4 dage" },
        { id: "koekken", name: "Køkkenmontering & tilpasning", base: 9500, perUnit: 650, days: "2–3 dage" },
        { id: "vinduer", name: "Udskiftning af vinduer & døre", base: 6500, perUnit: 980, days: "1–3 dage" },
        { id: "gulv", name: "Nyt trægulv & fodpaneler", base: 4000, perUnit: 720, days: "1–2 dage" }
      ],
      tiers: [
        { id: "std", name: "Standard kvalitet", mult: 1.0 },
        { id: "prem", name: "Snedker / Eg / Hårdttræ", mult: 1.28 },
        { id: "total", name: "Inkl. nedrivning & bortskaffelse", mult: 1.18 }
      ]
    },
    vvs: {
      title: "30-sekunders VVS-overslag",
      eyebrow: "Autoriseret Blik & VVS · Vejledende inkl. moms",
      unit: "enheder",
      minVal: 1,
      maxVal: 10,
      step: 1,
      defaultVal: 3,
      jobs: [
        { id: "bad", name: "Badeværelse / armatur & sanitet", base: 4800, perUnit: 3400, days: "1–3 dage" },
        { id: "varme", name: "Varmepumpe / gulvvarme service", base: 3200, perUnit: 1850, days: "1 dag" },
        { id: "roer", name: "Udskiftning af faldstamme / rør", base: 5500, perUnit: 2900, days: "1–2 dage" }
      ],
      tiers: [
        { id: "std", name: "Standard montering", mult: 1.0 },
        { id: "prem", name: "Messing / Hansgrohe / Vola", mult: 1.32 },
        { id: "akut", name: "Hurtig udrykning (inden 48t)", mult: 1.15 }
      ]
    },
    maler: {
      title: "30-sekunders maleroverslag",
      eyebrow: "Malerarbejde · Vejledende inkl. moms",
      unit: "m²",
      minVal: 15,
      maxVal: 180,
      step: 5,
      defaultVal: 55,
      jobs: [
        { id: "inde", name: "Indvendig maling (vægge & lofter)", base: 2800, perUnit: 145, days: "1–3 dage" },
        { id: "facade", name: "Facademaling & træværk ude", base: 4500, perUnit: 215, days: "2–4 dage" },
        { id: "spartel", name: "Fuldspartling, filt & 2x maling", base: 4200, perUnit: 260, days: "2–4 dage" }
      ],
      tiers: [
        { id: "std", name: "Mat vægmaling (glans 5)", mult: 1.0 },
        { id: "prem", name: "Vaskbar premium / farveskift", mult: 1.22 },
        { id: "afd", name: "Inkl. fuld afdækning & rengøring", mult: 1.12 }
      ]
    },
    bilpleje: {
      title: "30-sekunders bilpleje-overslag",
      eyebrow: "Polering & Keramisk Coating · Inkl. moms",
      unit: "trin",
      minVal: 1,
      maxVal: 3,
      step: 1,
      defaultVal: 2,
      jobs: [
        { id: "polering", name: "Lakkorrektion & dybdepolering", base: 2400, perUnit: 1350, days: "1 dag" },
        { id: "coating", name: "Keramisk lakforsegling (3–5 år)", base: 4900, perUnit: 1650, days: "1–2 dage" },
        { id: "kabine", name: "Komplet kabine- & læderpleje", base: 1450, perUnit: 650, days: "4–6 timer" }
      ],
      tiers: [
        { id: "std", name: "Personbil / Hatchback", mult: 1.0 },
        { id: "suv", name: "SUV / Stationcar / Elbil", mult: 1.18 },
        { id: "sport", name: "Specialbil / Showroom-finish", mult: 1.3 }
      ]
    },
    rengoering: {
      title: "30-sekunders rengøringsoverslag",
      eyebrow: "Privat & Erhverv · Fast pris inkl. moms",
      unit: "m²",
      minVal: 40,
      maxVal: 260,
      step: 10,
      defaultVal: 110,
      jobs: [
        { id: "fast", name: "Fast ugentlig / hver 14. dag", base: 450, perUnit: 5.5, days: "2–3 timer" },
        { id: "hoved", name: "Grundig hovedrengøring", base: 1150, perUnit: 14, days: "4–6 timer" },
        { id: "flyt", name: "Flytterengøring m. garanti", base: 1450, perUnit: 18, days: "5–7 timer" }
      ],
      tiers: [
        { id: "std", name: "Standard inkl. svanemærkede midler", mult: 1.0 },
        { id: "vinduer", name: "Inkl. indvendig vinduespudsning", mult: 1.2 },
        { id: "ovn", name: "Inkl. ovn, køleskab & afkalkning", mult: 1.25 }
      ]
    }
  };

  function detectTheme(el) {
    try {
      const bg = getComputedStyle(el || document.body).backgroundColor || "";
      const m = bg.match(/\d+/g);
      if (m && m.length >= 3) {
        const lum = (0.299 * +m[0] + 0.587 * +m[1] + 0.114 * +m[2]) / 255;
        if (lum < 0.45 && (m[3] === undefined || +m[3] > 0)) return "dark";
      }
    } catch {}
    return "light";
  }

  function fmt(num, currency) {
    const rounded = Math.round(num / 50) * 50;
    return rounded.toLocaleString("da-DK") + " " + (currency || "kr.");
  }

  function mount(host, userCfg) {
    if (!host) return null;
    const presetKey = (userCfg && userCfg.trade) || host.dataset.trade || "toemrer";
    const preset = PRESETS[presetKey] || PRESETS.toemrer;
    const cfg = Object.assign({
      business: host.dataset.business || "Din lokale fagmand",
      phone: host.dataset.phone || "",
      email: host.dataset.email || "",
      currency: host.dataset.currency || "kr.",
      theme: host.dataset.theme || detectTheme(host)
    }, preset, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const dark = cfg.theme === "dark";

    const state = {
      jobIdx: 0,
      tierIdx: 0,
      size: cfg.defaultVal || 20,
      zip: "",
      note: ""
    };

    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .card {
          background: ${dark ? "#171614" : "#FFFFFF"};
          color: ${dark ? "#F5F2EB" : "#151412"};
          border: 1px solid ${dark ? "rgba(255,255,255,0.11)" : "rgba(21,20,18,0.10)"};
          border-radius: 20px;
          padding: 26px;
          box-shadow: 0 20px 44px rgba(0,0,0,${dark ? "0.35" : "0.06"});
        }
        .eyebrow {
          font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase;
          color: #B08D57; margin-bottom: 6px;
        }
        h3 {
          font-family: "Cormorant Garamond", Georgia, serif;
          font-size: 30px; font-weight: 500; line-height: 1.1; margin-bottom: 18px;
        }
        .label {
          font-size: 11.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
          color: ${dark ? "#A7A196" : "#666158"}; margin: 16px 0 8px;
        }
        .pills { display: flex; flex-wrap: wrap; gap: 8px; }
        .pill {
          padding: 9px 13px; border-radius: 999px; font-size: 13px; font-weight: 500;
          border: 1px solid ${dark ? "rgba(255,255,255,0.14)" : "rgba(21,20,18,0.12)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"};
          color: ${dark ? "#F5F2EB" : "#151412"};
          cursor: pointer; transition: all 0.18s ease;
        }
        .pill:hover { border-color: #B08D57; }
        .pill.active { background: ${dark ? "#B08D57" : "#151412"}; color: ${dark ? "#151412" : "#F7F5F0"}; border-color: transparent; }
        .slider-row { display: flex; align-items: center; justify-content: space-between; gap: 14px; margin-top: 6px; }
        input[type="range"] {
          flex: 1; accent-color: #B08D57; height: 6px; cursor: pointer;
        }
        .size-val {
          font-weight: 600; font-size: 15px; min-width: 78px; text-align: right;
          padding: 6px 10px; border-radius: 10px;
          background: ${dark ? "#201E1B" : "#F7F5F0"};
        }
        .inputs { display: grid; grid-template-columns: 120px 1fr; gap: 10px; margin-top: 14px; }
        input[type="text"] {
          width: 100%; padding: 10px 12px; border-radius: 12px; font-size: 13.5px;
          border: 1px solid ${dark ? "rgba(255,255,255,0.14)" : "rgba(21,20,18,0.12)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"};
          color: ${dark ? "#F5F2EB" : "#151412"}; outline: none;
        }
        input[type="text"]:focus { border-color: #B08D57; }
        .result {
          margin-top: 20px; padding: 20px; border-radius: 16px;
          background: ${dark ? "#221F1B" : "#151412"}; color: #F7F5F0;
          display: flex; flex-direction: column; gap: 12px;
        }
        .res-top { display: flex; justify-content: space-between; align-items: baseline; flex-wrap: wrap; gap: 10px; }
        .res-label { font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; color: #D6BC8B; }
        .res-price { font-family: "Cormorant Garamond", Georgia, serif; font-size: 32px; font-weight: 600; line-height: 1.05; }
        .res-meta { font-size: 12.5px; color: rgba(247,245,240,0.75); }
        .ctas { display: flex; gap: 8px; flex-wrap: wrap; }
        .btn-main {
          padding: 11px 16px; border-radius: 999px; border: none; background: #B08D57; color: #151412;
          font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer;
        }
        .btn-main:hover { background: #D6BC8B; }
        .btn-sub {
          padding: 11px 14px; border-radius: 999px; border: 1px solid rgba(247,245,240,0.28);
          background: transparent; color: #F7F5F0; font-size: 13px; font-weight: 500; cursor: pointer;
        }
        .feedback { font-size: 12px; color: #D6BC8B; min-height: 16px; }
        @media (max-width: 560px) {
          .card { padding: 18px; }
          .inputs { grid-template-columns: 1fr; }
          .res-price { font-size: 26px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .pill { transition: none; }
        }
      </style>
      <div class="card">
        <div class="eyebrow">${cfg.eyebrow}</div>
        <h3>${cfg.title}</h3>
        <div class="label">1. Vælg opgave</div>
        <div class="pills" id="jobs"></div>
        <div class="label">2. Omfang (${cfg.unit})</div>
        <div class="slider-row">
          <input type="range" id="range" min="${cfg.minVal}" max="${cfg.maxVal}" step="${cfg.step}" value="${state.size}" aria-label="Omfang" />
          <span class="size-val" id="sizeVal">${state.size} ${cfg.unit}</span>
        </div>
        <div class="label">3. Niveau &amp; materialer</div>
        <div class="pills" id="tiers"></div>
        <div class="inputs">
          <input type="text" id="zip" placeholder="Postnr." maxlength="8" />
          <input type="text" id="note" placeholder="Kort beskrivelse (valgfrit, f.eks. ønsket opstart)" maxlength="90" />
        </div>
        <div class="result">
          <div class="res-top">
            <div>
              <div class="res-label">Vejledende prisoverslag (inkl. moms)</div>
              <div class="res-meta" id="meta"></div>
            </div>
            <div class="res-price" id="price"></div>
          </div>
          <div class="ctas">
            <a class="btn-main" id="smsBtn" href="#">Send overslag pr. SMS</a>
            <button type="button" class="btn-sub" id="copyBtn">Kopiér overslag</button>
          </div>
          <div class="feedback" id="fb">Uforpligtende overslag — du sparer ventetid og får hurtigere svar.</div>
        </div>
      </div>
    `;

    const jobsEl = shadow.getElementById("jobs");
    const tiersEl = shadow.getElementById("tiers");
    const rangeEl = shadow.getElementById("range");
    const sizeVal = shadow.getElementById("sizeVal");
    const priceEl = shadow.getElementById("price");
    const metaEl = shadow.getElementById("meta");
    const smsBtn = shadow.getElementById("smsBtn");
    const copyBtn = shadow.getElementById("copyBtn");
    const fbEl = shadow.getElementById("fb");

    function buildSummary() {
      const job = cfg.jobs[state.jobIdx];
      const tier = cfg.tiers[state.tierIdx];
      const mid = (job.base + job.perUnit * state.size) * tier.mult;
      const low = mid * 0.9;
      const high = mid * 1.12;
      const rangeText = `${fmt(low, cfg.currency)} – ${fmt(high, cfg.currency)}`;
      const msg = `Hej ${cfg.business}, jeg har lavet et overslag: ${job.name} (${state.size} ${cfg.unit}, ${tier.name}). Estimat: ${rangeText}.` +
        (state.zip ? ` Postnr: ${state.zip}.` : "") +
        (state.note ? ` Note: ${state.note}` : "");
      return { job, tier, rangeText, msg };
    }

    function render() {
      const { job, tier, rangeText, msg } = buildSummary();
      sizeVal.textContent = `${state.size} ${cfg.unit}`;
      priceEl.textContent = rangeText;
      metaEl.textContent = `${job.name} · ${tier.name} · Est. tid: ${job.days}`;
      smsBtn.href = cfg.phone
        ? `sms:${cfg.phone.replace(/\s+/g, "")}?&body=${encodeURIComponent(msg)}`
        : `mailto:${cfg.email || ""}?subject=${encodeURIComponent("Prisoverslag: " + job.name)}&body=${encodeURIComponent(msg)}`;
      smsBtn.textContent = cfg.phone ? `Send SMS (${cfg.phone})` : "Send forespørgsel";
    }

    cfg.jobs.forEach((j, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill" + (idx === 0 ? " active" : "");
      b.textContent = j.name;
      b.onclick = () => {
        state.jobIdx = idx;
        jobsEl.querySelectorAll(".pill").forEach((p, i) => p.classList.toggle("active", i === idx));
        render();
      };
      jobsEl.appendChild(b);
    });

    cfg.tiers.forEach((t, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill" + (idx === 0 ? " active" : "");
      b.textContent = t.name;
      b.onclick = () => {
        state.tierIdx = idx;
        tiersEl.querySelectorAll(".pill").forEach((p, i) => p.classList.toggle("active", i === idx));
        render();
      };
      tiersEl.appendChild(b);
    });

    rangeEl.addEventListener("input", () => {
      state.size = Number(rangeEl.value);
      render();
    });
    shadow.getElementById("zip").addEventListener("input", (e) => { state.zip = e.target.value.trim(); render(); });
    shadow.getElementById("note").addEventListener("input", (e) => { state.note = e.target.value.trim(); render(); });
    copyBtn.addEventListener("click", async () => {
      const { msg } = buildSummary();
      try {
        await navigator.clipboard.writeText(msg);
        fbEl.textContent = "Overslag kopieret — klar til SMS eller e-mail.";
      } catch {
        fbEl.textContent = msg;
      }
    });

    render();
    return { update: render, getSummary: buildSummary };
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-estimator]").forEach((el) => {
      if (!el.dataset.pbEstimatorMounted) {
        el.dataset.pbEstimatorMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandEstimator = { mount, PRESETS };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }
})();
