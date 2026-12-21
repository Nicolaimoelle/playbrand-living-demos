/*!
 * Play Brand Living Advisor v1.0 (Shadow DOM 20-Second Guided Selector)
 * Removes buyer hesitation in Clinics, Salons, Webshops, and Trades in 3 calm taps.
 * Zero CSS leakage. Excludes checkout/cart paths. Respects prefers-reduced-motion.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  const PRESETS = {
    klinik: {
      eyebrow: "20-sekunders guide · Find din behandling",
      title: "Hvilken behandling passer bedst til dig?",
      steps: [
        { q: "1. Hvad ønsker du primært hjælp til?", opts: ["Smerter / spændinger", "Stress, søvn & indre ro", "Kredsløb & trætte ben", "Forebyggende velvære"] },
        { q: "2. Foretrækker du med eller uden nåle?", opts: ["Gerne klassisk akupunktur", "Helst uden nåle", "Begge dele er fint"] },
        { q: "3. Har du Sygeforsikringen 'danmark'?", opts: ["Ja (ønsker RAB-tilskud)", "Privat sundhedsforsikring", "Nej / ved ikke"] }
      ],
      resolve: (a) => {
        if (a[1] === 1) return { name: "Kinesisk Punktmassage (Tui Na) + Moxa-varme", price: "550–650 kr.", why: "Dyb målrettet behandling helt uden nåle, afsluttet med 5–15 min. beroligende varme.", tag: "Uden nåle · RAB" };
        if (a[0] === 2) return { name: "Zoneterapi inkl. varmt urtefodbad (RAB)", price: "550–650 kr.", why: "Varmt urtefodbad efterfulgt af klassisk kinesisk zoneterapi for kredsløb og rolig søvn.", tag: "RAB · Tilskudsberettiget" };
        if (a[0] === 0) return { name: "Klassisk RAB-Akupunktur & Cupping", price: "550–650 kr.", why: "Målrettet akupunktur langs kroppens meridianer kombineret med skånsom cupping.", tag: "RAB · Tilskudsberettiget" };
        return { name: "Akupunktur & Mild Moxa-varmeterapi (RAB)", price: "550–650 kr.", why: "Rolig afbalancering med klassisk akupunktur og dyb, behagelig Moxa-varme.", tag: "Mest valgt · RAB" };
      }
    },
    frisoer: {
      eyebrow: "20-sekunders hårguide · Undgå forkert tid",
      title: "Find den rigtige behandling & tidsramme",
      steps: [
        { q: "1. Hvad drømmer du om i dag?", opts: ["Naturligt lyse striber (Balayage)", "Klip & form", "Farve & ekstra glans", "Genopbyggende kur"] },
        { q: "2. Hvor langt / kraftigt er dit hår?", opts: ["Kort / skulderlangt", "Langt / normalt", "Langt & meget kraftigt"] },
        { q: "3. Hvornår blev det sidst farvet?", opts: ["Aldrig / over 6 mdr. siden", "Inden for 2–5 mdr.", "Ønsker kun klip / kur"] }
      ],
      resolve: (a) => {
        if (a[0] === 0) return { name: a[1] === 2 ? "Balayage Stor Pakke + Gloss & Kur (3 timer)" : "Balayage & Gloss Signatur (2,5 timer)", price: a[1] === 2 ? "2.150 kr." : "1.850 kr.", why: "Sikrer rigelig tid til bløde overgange uden stress i stolen.", tag: "Rigtig tidsramme" };
        if (a[0] === 2) return { name: "Bundfarve + Gloss & Føn (1,5 timer)", price: "1.195 kr.", why: "Frisker farven op og giver spejlblank finish.", tag: "Populær pakke" };
        if (a[0] === 3) return { name: "Intensiv Genopbyggende Kur & Klip (75 min)", price: "895 kr.", why: "Styrker spidserne med hovedbundsmassage og præcis formklip.", tag: "Velvære" };
        return { name: "Signatur Klip inkl. vask, massage & styling (60 min)", price: "595 kr.", why: "Skræddersyet klip der holder formen i hverdagen.", tag: "Mest valgt" };
      }
    },
    webshop: {
      eyebrow: "20-sekunders produktguide · 24/7 rådgiver",
      title: "Find den rigtige gave eller pakke",
      steps: [
        { q: "1. Hvem skal forkæles?", opts: ["Nyfødt / Barselsgave", "Barn 1–4 år", "Voksen / Hverdagsvelvære"] },
        { q: "2. Hvad er dit budget?", opts: ["Under 400 kr.", "400 – 750 kr. (fri fragt)", "Over 750 kr. (luksuspakke)"] },
        { q: "3. Hvad vægter du højest?", opts: ["Økologisk & blødt (uld/bomuld)", "Tidløst trælegetøj", "Klar gaveæske m. kort"] }
      ],
      resolve: (a) => {
        if (a[0] === 0) return { name: "Barselsgaveæske i Hør (Joha Uld + BIBS)", price: "549 kr.", why: "Vores mest elskede gave til nybagte forældre — inkl. fri fragt og håndskrevet kort.", tag: "Fri fragt · Klar til gave" };
        if (a[0] === 1) return { name: "GRIMMS Regnbue + Mushie Stabeltårn Pakke", price: "689 kr.", why: "Bæredygtigt trælegetøj der holder i årevis og pynter på børneværelset.", tag: "Bestseller" };
        return { name: "Nordisk Velvære Ritual-sæt (3 dele)", price: "499 kr.", why: "Komplet hverdagspakke sammensat til ro, energi og nem genbestilling.", tag: "Fri fragt" };
      }
    },
    toemrer: {
      eyebrow: "20-sekunders projektguide · Klar retning",
      title: "Hvilken løsning passer bedst til dit hus?",
      steps: [
        { q: "1. Hvad skal opgraderes?", opts: ["Ny træterrasse", "Vinduer & yderdøre", "Nyt køkken / gulv", "Tilbygning / tag"] },
        { q: "2. Hvad er vigtigst for dig?", opts: ["Minimal vedligeholdelse", "Eksklusivt snedker-udtryk", "Hurtig udførelse & fast pris"] },
        { q: "3. Ønsket tidshorisont?", opts: ["Inden for 4 uger", "Næste 2–3 måneder", "Planlægger til næste sæson"] }
      ],
      resolve: (a) => {
        if (a[0] === 0) return { name: a[1] === 0 ? "Vedligeholdelseslet Hårdttræsterrasse (Ipe/Cumaru)" : "Arkitekttegnet Træterrasse m. skjulte skruer", price: "Fra 28.000 kr. inkl. moms", why: "Lang levetid i vestjysk vejr med skarpe samlinger og fast tidsplan.", tag: "Fast pris muligt" };
        if (a[0] === 1) return { name: "3-lags Energi-vinduer (Træ/Alu) inkl. montering", price: "Fra 24.500 kr. inkl. moms", why: "Lavere varmeregning og nul maling udvendigt i årtier.", tag: "Energibesparende" };
        return { name: "Komplet Snedker- & Tømrerentreprise m. én kontaktperson", price: "Fast overslag på 24 timer", why: "Vi styrer opmåling, materialer og finish fra start til slut.", tag: "Lokal fagmand" };
      }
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

  function mount(host, userCfg) {
    if (!host) return null;
    const key = (userCfg && userCfg.preset) || host.dataset.preset || "klinik";
    const preset = PRESETS[key] || PRESETS.klinik;
    const cfg = Object.assign({
      business: host.dataset.business || "Din lokale ekspert",
      phone: host.dataset.phone || "",
      theme: host.dataset.theme || detectTheme(host)
    }, preset, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const dark = cfg.theme === "dark";
    const answers = [0, 0, 0];

    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .card {
          background: ${dark ? "#171614" : "#FFFFFF"};
          color: ${dark ? "#F5F2EB" : "#151412"};
          border: 1px solid ${dark ? "rgba(255,255,255,0.11)" : "rgba(21,20,18,0.10)"};
          border-radius: 20px; padding: 26px;
          box-shadow: 0 20px 44px rgba(0,0,0,${dark ? "0.35" : "0.06"});
        }
        .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #B08D57; margin-bottom: 6px; }
        h3 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 30px; font-weight: 500; line-height: 1.1; margin-bottom: 18px; }
        .q { font-size: 12px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: ${dark ? "#A7A196" : "#666158"}; margin: 16px 0 8px; }
        .pills { display: flex; flex-wrap: wrap; gap: 8px; }
        .pill {
          padding: 9px 13px; border-radius: 999px; font-size: 13px; font-weight: 500; cursor: pointer;
          border: 1px solid ${dark ? "rgba(255,255,255,0.14)" : "rgba(21,20,18,0.12)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"}; color: inherit; transition: all 0.18s ease;
        }
        .pill.active { background: #151412; color: #F7F5F0; border-color: #151412; }
        .rec {
          margin-top: 22px; padding: 20px; border-radius: 16px;
          background: linear-gradient(155deg, #1E352C 0%, #14241E 100%); color: #F7F4EC;
          display: flex; flex-direction: column; gap: 10px;
        }
        .rec-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; }
        .rec-tag { font-size: 10.5px; letter-spacing: 0.12em; text-transform: uppercase; color: #D6BC8B; font-weight: 600; }
        .rec-price { font-family: "Cormorant Garamond", Georgia, serif; font-size: 24px; font-weight: 600; color: #D6BC8B; }
        .rec-name { font-family: "Cormorant Garamond", Georgia, serif; font-size: 26px; font-weight: 500; line-height: 1.15; }
        .rec-why { font-size: 13.5px; color: rgba(247,244,236,0.82); }
        .ctas { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 4px; }
        .btn-main {
          padding: 10px 16px; border-radius: 999px; border: none; background: #B08D57; color: #151412;
          font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer;
        }
        .btn-sub {
          padding: 10px 14px; border-radius: 999px; border: 1px solid rgba(247,244,236,0.3);
          background: transparent; color: #F7F4EC; font-size: 13px; font-weight: 500; cursor: pointer;
        }
        @media (max-width: 560px) { .card { padding: 18px; } .rec-name { font-size: 22px; } }
        @media (prefers-reduced-motion: reduce) { .pill { transition: none; } }
      </style>
      <div class="card">
        <div class="eyebrow">${cfg.eyebrow}</div>
        <h3>${cfg.title}</h3>
        <div id="stepsWrap"></div>
        <div class="rec">
          <div class="rec-top">
            <span class="rec-tag" id="recTag"></span>
            <span class="rec-price" id="recPrice"></span>
          </div>
          <div class="rec-name" id="recName"></div>
          <div class="rec-why" id="recWhy"></div>
          <div class="ctas">
            <a class="btn-main" id="ctaBtn" href="#">Vælg &amp; send forespørgsel</a>
            <button type="button" class="btn-sub" id="copyBtn">Kopiér anbefaling</button>
          </div>
        </div>
      </div>
    `;

    const stepsWrap = shadow.getElementById("stepsWrap");
    const recTag = shadow.getElementById("recTag");
    const recPrice = shadow.getElementById("recPrice");
    const recName = shadow.getElementById("recName");
    const recWhy = shadow.getElementById("recWhy");
    const ctaBtn = shadow.getElementById("ctaBtn");
    const copyBtn = shadow.getElementById("copyBtn");

    function render() {
      const r = cfg.resolve(answers);
      recTag.textContent = `Anbefalet match · ${r.tag}`;
      recPrice.textContent = r.price;
      recName.textContent = r.name;
      recWhy.textContent = r.why;
      const msg = `Hej ${cfg.business}, guiden anbefalede: ${r.name} (${r.price}). Jeg vil gerne høre mere eller booke en tid.`;
      ctaBtn.href = cfg.phone ? `sms:${cfg.phone.replace(/\s+/g, "")}?&body=${encodeURIComponent(msg)}` : "#";
      ctaBtn.textContent = cfg.phone ? `Vælg & send SMS (${cfg.phone})` : "Vælg denne løsning";
    }

    cfg.steps.forEach((st, sIdx) => {
      const qEl = document.createElement("div");
      qEl.className = "q";
      qEl.textContent = st.q;
      const pWrap = document.createElement("div");
      pWrap.className = "pills";
      st.opts.forEach((opt, oIdx) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "pill" + (oIdx === 0 ? " active" : "");
        b.textContent = opt;
        b.onclick = () => {
          answers[sIdx] = oIdx;
          pWrap.querySelectorAll(".pill").forEach((el, i) => el.classList.toggle("active", i === oIdx));
          render();
        };
        pWrap.appendChild(b);
      });
      stepsWrap.appendChild(qEl);
      stepsWrap.appendChild(pWrap);
    });

    copyBtn.addEventListener("click", async () => {
      const r = cfg.resolve(answers);
      try {
        await navigator.clipboard.writeText(`${r.name} (${r.price}) — ${r.why}`);
        copyBtn.textContent = "Kopieret";
        setTimeout(() => { copyBtn.textContent = "Kopiér anbefaling"; }, 1800);
      } catch {}
    });

    render();
    return { update: render };
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-advisor]").forEach((el) => {
      if (!el.dataset.pbAdvisorMounted) {
        el.dataset.pbAdvisorMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandAdvisor = { mount, PRESETS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount);
  else autoMount();
})();
