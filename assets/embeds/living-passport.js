/*!
 * Play Brand Living Passport v1.0 (Shadow DOM Digital Care, Warranty & Refill Card)
 * Turns one-off customers into repeat clients with 1-tap .ics care reminders and rebook/refill SMS.
 * Zero CSS leakage. Excludes checkout/cart paths. Respects prefers-reduced-motion.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  const PRESETS = {
    auto: {
      eyebrow: "Digitalt Service- & Lakpas · Garanti",
      title: "Keramisk Coating & Årligt Servicepas",
      intervalMonths: 12,
      intervalLabel: "Næste anbefalede vedligehold om 12 mdr.",
      care: ["Undgå børstevask de første 14 dage", "Brug pH-neutral autoshampoo", "Årligt top-coat tjek bevarer 5 års garanti"],
      cta: "Book årligt tjek pr. SMS"
    },
    klinik: {
      eyebrow: "Dit Behandlingspas · Vedligeholdelse",
      title: "Anbefalet opfølgning & hjemmeråd",
      intervalMonths: 1,
      intervalLabel: "Anbefalet genbesøg om 4 uger",
      care: ["Drik ekstra vand de første 24 timer efter behandling", "Hold nakke og lænd varm i aften", "Medbring 2 håndklæder ved næste besøg"],
      cta: "Book opfølgning pr. SMS"
    },
    toemrer: {
      eyebrow: "Kvalitets- & Vedligeholdelsespas",
      title: "Træterrasse & Snedkerarbejde",
      intervalMonths: 12,
      intervalLabel: "Anbefalet oliebehandling hvert forår (12 mdr.)",
      care: ["Rengør let med trærens før forårsolie", "Undgå højtryksrenser tæt på træfibrene", "5 års håndværksgaranti gennem lokal fagmand"],
      cta: "Bestil forårsvedligehold pr. SMS"
    }
  };

  function pad(n) { return String(n).padStart(2, "0"); }
  function buildReminderIcs(cfg) {
    const dt = new Date();
    dt.setMonth(dt.getMonth() + (cfg.intervalMonths || 6));
    const ymd = `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}`;
    return [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Play Brand//Living Passport//DA",
      "BEGIN:VEVENT",
      `UID:pb-pass-${Date.now()}@playbrand.dk`,
      `DTSTART;VALUE=DATE:${ymd}`,
      `SUMMARY:Tid til opfølgning · ${cfg.business}`,
      `DESCRIPTION:${cfg.title}. Ring eller send SMS til ${cfg.phone}.`,
      "BEGIN:VALARM",
      "TRIGGER:-PT24H",
      "ACTION:DISPLAY",
      `DESCRIPTION:Påmindelse: ${cfg.title} hos ${cfg.business}`,
      "END:VALARM",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");
  }

  function mount(host, userCfg) {
    if (!host) return null;
    const key = (userCfg && userCfg.preset) || host.dataset.preset || "auto";
    const preset = PRESETS[key] || PRESETS.auto;
    const cfg = Object.assign({
      business: host.dataset.business || "Din lokale specialist",
      phone: host.dataset.phone || "97 42 31 69"
    }, preset, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });

    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .pass {
          background: linear-gradient(155deg, #1B1917 0%, #11100E 100%);
          color: #F7F4EC; border-radius: 22px; padding: 26px;
          border: 1px solid rgba(214,188,139,0.34);
          box-shadow: 0 24px 50px rgba(0,0,0,0.22);
        }
        .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #D6BC8B; margin-bottom: 6px; }
        h3 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 30px; font-weight: 500; line-height: 1.1; margin-bottom: 6px; }
        .sub { font-size: 13px; color: rgba(247,244,236,0.74); margin-bottom: 18px; }
        .list { list-style: none; display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px; }
        .list li {
          padding: 11px 14px; border-radius: 12px; font-size: 13.5px;
          background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.08);
        }
        .ctas { display: flex; flex-wrap: wrap; gap: 10px; }
        .btn-main {
          padding: 11px 16px; border-radius: 999px; border: none; background: #B08D57; color: #151412;
          font-size: 13px; font-weight: 600; cursor: pointer;
        }
        .btn-sub {
          padding: 11px 15px; border-radius: 999px; border: 1px solid rgba(214,188,139,0.4);
          background: transparent; color: #F7F4EC; font-size: 13px; font-weight: 500; text-decoration: none;
        }
        @media (max-width: 560px) { .pass { padding: 18px; } }
        @media (prefers-reduced-motion: reduce) { * { transition: none; } }
      </style>
      <div class="pass">
        <div class="eyebrow">${cfg.eyebrow} · ${cfg.business}</div>
        <h3>${cfg.title}</h3>
        <div class="sub">${cfg.intervalLabel}</div>
        <ul class="list">${cfg.care.map((c) => `<li>${c}</li>`).join("")}</ul>
        <div class="ctas">
          <button type="button" class="btn-main" id="icsBtn">Gem påmindelse i kalender (.ics)</button>
          <a class="btn-sub" href="sms:${cfg.phone.replace(/\s+/g, "")}?&body=${encodeURIComponent("Hej " + cfg.business + ", jeg vil gerne booke opfølgning til: " + cfg.title)}">${cfg.cta}</a>
        </div>
      </div>
    `;

    shadow.getElementById("icsBtn").addEventListener("click", () => {
      const ics = buildReminderIcs(cfg);
      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "vedligeholdelse-paamindelse.ics";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });

    return {};
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-passport]").forEach((el) => {
      if (!el.dataset.pbPassportMounted) {
        el.dataset.pbPassportMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandPassport = { mount, PRESETS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount);
  else autoMount();
})();
