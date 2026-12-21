/*!
 * Play Brand Living Booker v1.0 (Shadow DOM 3-Step Slot Booker + Auto-Calendar .ics)
 * Captures after-hours bookings and cuts no-shows with automatic 24h & 2h calendar reminders.
 * Zero CSS leakage. Excludes checkout/cart paths. Respects prefers-reduced-motion.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  const PRESETS = {
    klinik: {
      eyebrow: "Kalender-synkroniseret booking · 24t & 2t påmindelse",
      title: "Book din tid på 30 sekunder",
      checklist: "Husk venligst 2 håndklæder. Påmindelse tilføjes automatisk i din kalender.",
      services: [
        { name: "Akupunktur & Øre-akupunktur (RAB)", duration: 60, price: "550–650 kr." },
        { name: "Zoneterapi inkl. urtefodbad (RAB)", duration: 60, price: "550–650 kr." },
        { name: "Kinesisk Punktmassage (uden nåle)", duration: 60, price: "550–650 kr." },
        { name: "Cupping & Jade Gua Sha", duration: 45, price: "550 kr." }
      ],
      slots: ["09:00", "10:30", "12:30", "14:00", "16:00", "17:30"]
    },
    frisoer: {
      eyebrow: "Online tidsbestilling · Direkte i kalenderen",
      title: "Vælg behandling & ledig tid",
      checklist: "Gratis afbud senest 24 timer før. Parkering lige ved døren.",
      services: [
        { name: "Dameklip inkl. vask & føn", duration: 60, price: "595 kr." },
        { name: "Balayage & Gloss-behandling", duration: 150, price: "1.850 kr." },
        { name: "Herreklip & styling", duration: 30, price: "365 kr." },
        { name: "Kurbehandling & hovedbundsmassage", duration: 45, price: "450 kr." }
      ],
      slots: ["09:00", "10:15", "11:30", "13:30", "15:00", "16:30"]
    },
    auto: {
      eyebrow: "Værkstedsbooking · Nøgleindkast 24/7",
      title: "Book værkstedstid eller bilpleje",
      checklist: "Aflever nøglen i nøgleboksen fra kl. 07:00. Lånebil kan tilvælges.",
      services: [
        { name: "Serviceeftersyn (bevarer fabriksgaranti)", duration: 120, price: "Fra 2.195 kr." },
        { name: "Lakkorrektion & Keramisk Coating", duration: 240, price: "Fra 4.900 kr." },
        { name: "Dækskifte & 4-hjulsudmåling", duration: 60, price: "695 kr." },
        { name: "Klargøring til syn", duration: 90, price: "995 kr." }
      ],
      slots: ["07:30", "08:30", "10:00", "12:00", "14:00"]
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

  function nextDays(count) {
    const out = [];
    const d = new Date();
    const daysDa = ["Søn", "Man", "Tir", "Ons", "Tor", "Fre", "Lør"];
    const monthsDa = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
    while (out.length < count) {
      d.setDate(d.getDate() + 1);
      if (d.getDay() === 0) continue; // skip Sunday by default
      out.push({
        iso: d.toISOString().slice(0, 10),
        label: `${daysDa[d.getDay()]} ${d.getDate()}. ${monthsDa[d.getMonth()]}`,
        dateObj: new Date(d.getTime())
      });
    }
    return out;
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function formatIcsDate(dateObj, hhmm, addMin) {
    const [hh, mm] = hhmm.split(":").map(Number);
    const dt = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), hh, mm + (addMin || 0), 0);
    return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}T${pad(dt.getHours())}${pad(dt.getMinutes())}00`;
  }

  function buildIcs(cfg, svc, day, slot) {
    const dtStart = formatIcsDate(day.dateObj, slot, 0);
    const dtEnd = formatIcsDate(day.dateObj, slot, svc.duration || 60);
    const uid = `pb-${Date.now()}@playbrand.dk`;
    const desc = `${svc.name} (${svc.price}) hos ${cfg.business}. ${cfg.checklist}`;
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Play Brand//Living Booker//DA",
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTART:${dtStart}`,
      `DTEND:${dtEnd}`,
      `SUMMARY:${svc.name} · ${cfg.business}`,
      `LOCATION:${cfg.address}`,
      `DESCRIPTION:${desc.replace(/\n/g, " ")}`,
      "BEGIN:VALARM",
      "TRIGGER:-PT24H",
      "ACTION:DISPLAY",
      `DESCRIPTION:Påmindelse i morgen: ${svc.name} hos ${cfg.business}`,
      "END:VALARM",
      "BEGIN:VALARM",
      "TRIGGER:-PT2H",
      "ACTION:DISPLAY",
      `DESCRIPTION:Om 2 timer: ${svc.name} · ${cfg.checklist}`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
  }

  function mount(host, userCfg) {
    if (!host) return null;
    const key = (userCfg && userCfg.preset) || host.dataset.preset || "klinik";
    const preset = PRESETS[key] || PRESETS.klinik;
    const cfg = Object.assign({
      business: host.dataset.business || "Din lokale klinik",
      address: host.dataset.address || "7500 Holstebro",
      phone: host.dataset.phone || "",
      theme: host.dataset.theme || detectTheme(host)
    }, preset, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const dark = cfg.theme === "dark";
    const days = nextDays(6);
    const state = { svcIdx: 0, dayIdx: 0, slotIdx: 1, name: "", phone: "" };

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
        .eyebrow {
          font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase;
          color: #B08D57; margin-bottom: 6px;
        }
        h3 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 30px; font-weight: 500; line-height: 1.1; margin-bottom: 16px; }
        .label {
          font-size: 11.5px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase;
          color: ${dark ? "#A7A196" : "#666158"}; margin: 16px 0 8px;
        }
        .svc-list { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px; }
        .svc {
          text-align: left; padding: 12px 13px; border-radius: 14px; cursor: pointer;
          border: 1px solid ${dark ? "rgba(255,255,255,0.13)" : "rgba(21,20,18,0.11)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"}; color: inherit; transition: all 0.18s ease;
        }
        .svc.active { background: ${dark ? "#2A3E35" : "#EEF3F0"}; border-color: #28463B; box-shadow: 0 0 0 1px #28463B; }
        .svc-name { font-size: 13.5px; font-weight: 600; line-height: 1.25; }
        .svc-meta { font-size: 12px; opacity: 0.72; margin-top: 3px; }
        .row { display: flex; flex-wrap: wrap; gap: 7px; }
        .pill {
          padding: 8px 12px; border-radius: 999px; font-size: 12.5px; font-weight: 500; cursor: pointer;
          border: 1px solid ${dark ? "rgba(255,255,255,0.14)" : "rgba(21,20,18,0.12)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"}; color: inherit;
        }
        .pill.active { background: #28463B; color: #F7F5F0; border-color: #28463B; }
        .inputs { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 14px; }
        input {
          width: 100%; padding: 10px 12px; border-radius: 12px; font-size: 13.5px;
          border: 1px solid ${dark ? "rgba(255,255,255,0.14)" : "rgba(21,20,18,0.12)"};
          background: ${dark ? "#201E1B" : "#F7F5F0"}; color: inherit; outline: none;
        }
        input:focus { border-color: #28463B; }
        .checklist {
          margin-top: 14px; padding: 11px 14px; border-radius: 12px; font-size: 12.5px;
          background: ${dark ? "rgba(176,141,87,0.12)" : "#F6F1E7"};
          color: ${dark ? "#E8D5B0" : "#554426"};
        }
        .confirm {
          margin-top: 18px; padding: 18px; border-radius: 16px;
          background: #1B3028; color: #F7F4EC; display: flex; flex-direction: column; gap: 12px;
        }
        .c-summary { font-family: "Cormorant Garamond", Georgia, serif; font-size: 22px; line-height: 1.2; }
        .c-sub { font-size: 12.5px; color: rgba(247,244,236,0.78); }
        .ctas { display: flex; flex-wrap: wrap; gap: 8px; }
        .btn-main {
          padding: 10px 15px; border-radius: 999px; border: none; background: #B08D57; color: #151412;
          font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer;
        }
        .btn-sub {
          padding: 10px 14px; border-radius: 999px; border: 1px solid rgba(247,244,236,0.3);
          background: transparent; color: #F7F4EC; font-size: 13px; font-weight: 500; text-decoration: none; cursor: pointer;
        }
        @media (max-width: 600px) {
          .card { padding: 18px; }
          .svc-list, .inputs { grid-template-columns: 1fr; }
        }
        @media (prefers-reduced-motion: reduce) {
          .svc { transition: none; }
        }
      </style>
      <div class="card">
        <div class="eyebrow">${cfg.eyebrow}</div>
        <h3>${cfg.title}</h3>
        <div class="label">1. Vælg behandling / ydelse</div>
        <div class="svc-list" id="svcs"></div>
        <div class="label">2. Vælg dag</div>
        <div class="row" id="days"></div>
        <div class="label">3. Vælg ledigt tidspunkt</div>
        <div class="row" id="slots"></div>
        <div class="inputs">
          <input type="text" id="name" placeholder="Dit navn" maxlength="48" />
          <input type="tel" id="phone" placeholder="Mobilnummer (til SMS-bekræftelse)" maxlength="24" />
        </div>
        <div class="checklist">${cfg.checklist}</div>
        <div class="confirm">
          <div>
            <div class="c-summary" id="cSummary"></div>
            <div class="c-sub" id="cSub"></div>
          </div>
          <div class="ctas">
            <a class="btn-main" id="smsBtn" href="#">Bekræft pr. SMS</a>
            <button type="button" class="btn-sub" id="icsBtn">Gem i Apple / Outlook (.ics)</button>
            <a class="btn-sub" id="gcalBtn" href="#" target="_blank" rel="noopener">Google Kalender</a>
          </div>
        </div>
      </div>
    `;

    const svcsEl = shadow.getElementById("svcs");
    const daysEl = shadow.getElementById("days");
    const slotsEl = shadow.getElementById("slots");
    const cSummary = shadow.getElementById("cSummary");
    const cSub = shadow.getElementById("cSub");
    const smsBtn = shadow.getElementById("smsBtn");
    const icsBtn = shadow.getElementById("icsBtn");
    const gcalBtn = shadow.getElementById("gcalBtn");

    function render() {
      const svc = cfg.services[state.svcIdx];
      const day = days[state.dayIdx];
      const slot = cfg.slots[state.slotIdx];
      cSummary.textContent = `${svc.name} · ${day.label} kl. ${slot}`;
      cSub.textContent = `${cfg.business} · ${cfg.address} · ${svc.price} · Inkl. 24t & 2t påmindelse`;
      const smsMsg = `Hej ${cfg.business}, jeg ønsker at booke: ${svc.name} (${day.label} kl. ${slot}).` +
        (state.name ? ` Navn: ${state.name}.` : "") +
        (state.phone ? ` Tlf: ${state.phone}.` : "");
      smsBtn.href = cfg.phone
        ? `sms:${cfg.phone.replace(/\s+/g, "")}?&body=${encodeURIComponent(smsMsg)}`
        : `#`;
      smsBtn.textContent = cfg.phone ? `Bekræft pr. SMS (${cfg.phone})` : "Bekræft tidsforespørgsel";

      const gStart = formatIcsDate(day.dateObj, slot, 0);
      const gEnd = formatIcsDate(day.dateObj, slot, svc.duration || 60);
      gcalBtn.href = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(svc.name + " · " + cfg.business)}&dates=${gStart}/${gEnd}&location=${encodeURIComponent(cfg.address)}&details=${encodeURIComponent(cfg.checklist)}`;
    }

    cfg.services.forEach((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "svc" + (i === 0 ? " active" : "");
      b.innerHTML = `<div class="svc-name">${s.name}</div><div class="svc-meta">${s.duration} min · ${s.price}</div>`;
      b.onclick = () => {
        state.svcIdx = i;
        svcsEl.querySelectorAll(".svc").forEach((el, idx) => el.classList.toggle("active", idx === i));
        render();
      };
      svcsEl.appendChild(b);
    });

    days.forEach((d, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill" + (i === 0 ? " active" : "");
      b.textContent = d.label;
      b.onclick = () => {
        state.dayIdx = i;
        daysEl.querySelectorAll(".pill").forEach((el, idx) => el.classList.toggle("active", idx === i));
        render();
      };
      daysEl.appendChild(b);
    });

    cfg.slots.forEach((sl, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill" + (i === state.slotIdx ? " active" : "");
      b.textContent = sl;
      b.onclick = () => {
        state.slotIdx = i;
        slotsEl.querySelectorAll(".pill").forEach((el, idx) => el.classList.toggle("active", idx === i));
        render();
      };
      slotsEl.appendChild(b);
    });

    shadow.getElementById("name").addEventListener("input", (e) => { state.name = e.target.value.trim(); render(); });
    shadow.getElementById("phone").addEventListener("input", (e) => { state.phone = e.target.value.trim(); render(); });

    icsBtn.addEventListener("click", () => {
      const svc = cfg.services[state.svcIdx];
      const day = days[state.dayIdx];
      const slot = cfg.slots[state.slotIdx];
      const ics = buildIcs(cfg, svc, day, slot);
      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `aftale-${day.iso}.ics`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    render();
    return { update: render };
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-booker]").forEach((el) => {
      if (!el.dataset.pbBookerMounted) {
        el.dataset.pbBookerMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandBooker = { mount, PRESETS };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }
})();
