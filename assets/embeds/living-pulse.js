/*!
 * Play Brand Living Pulse v1.0 (Shadow DOM Local Trust, Open-Status & Service-Radius Bar)
 * Answers "Are they open? Do they cover my postcode? When is the next free slot?" in 2 seconds.
 * Uses real Europe/Copenhagen time. Zero CSS leakage. Excludes checkout/cart paths.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  function cphNow() {
    try {
      const parts = new Intl.DateTimeFormat("da-DK", {
        timeZone: "Europe/Copenhagen", weekday: "short", hour: "2-digit", minute: "2-digit", hour12: false
      }).formatToParts(new Date());
      const h = Number(parts.find((p) => p.type === "hour")?.value || 10);
      const wd = (parts.find((p) => p.type === "weekday")?.value || "man").toLowerCase();
      return { h, isSun: wd.startsWith("søn"), isSat: wd.startsWith("lør") };
    } catch {
      return { h: 10, isSun: false, isSat: false };
    }
  }

  function mount(host, userCfg) {
    if (!host) return null;
    const cfg = Object.assign({
      business: host.dataset.business || "Lokal Fagmand · Holstebro",
      area: host.dataset.area || "Holstebro, Struer & Lemvig (7500–7620)",
      zips: (host.dataset.zips || "7500,7550,7560,7570,7600,7620,7830,7490").split(",").map((z) => z.trim()),
      nextSlot: host.dataset.nextSlot || "Næste ledige tid: Torsdag kl. 10:30",
      rating: host.dataset.rating || "5,0 på Google · Lokal CVR",
      phone: host.dataset.phone || "97 42 31 69",
      openHour: Number(host.dataset.openHour || 8),
      closeHour: Number(host.dataset.closeHour || 18)
    }, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const now = cphNow();
    const isOpen = !now.isSun && now.h >= cfg.openHour && now.h < cfg.closeHour;

    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .pulse {
          background: #151412; color: #F7F5F0; border-radius: 18px; padding: 18px 22px;
          border: 1px solid rgba(214,188,139,0.28);
          display: flex; flex-direction: column; gap: 14px;
          box-shadow: 0 18px 40px rgba(21,20,18,0.18);
        }
        .top { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; }
        .status { display: inline-flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 500; }
        .dot { width: 8px; height: 8px; border-radius: 50%; background: ${isOpen ? "#52C48A" : "#D6BC8B"}; }
        .meta { font-size: 12.5px; color: rgba(247,245,240,0.75); }
        .slot { font-size: 12.5px; font-weight: 600; color: #D6BC8B; }
        .bottom { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; border-top: 1px solid rgba(255,255,255,0.10); padding-top: 12px; }
        .zip-box { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
        input {
          width: 112px; padding: 8px 11px; border-radius: 999px; font-size: 13px;
          border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.06); color: #F7F5F0; outline: none;
        }
        input:focus { border-color: #D6BC8B; }
        .zip-res { font-size: 12.5px; color: #D6BC8B; }
        .btn {
          padding: 9px 15px; border-radius: 999px; background: #B08D57; color: #151412;
          font-size: 12.5px; font-weight: 600; text-decoration: none;
        }
        @media (prefers-reduced-motion: reduce) { * { transition: none; } }
      </style>
      <div class="pulse">
        <div class="top">
          <div>
            <div class="status"><span class="dot"></span>${isOpen ? "Åben nu i dansk tid" : "Svarer på SMS fra kl. 07:30"} · ${cfg.business}</div>
            <div class="meta">${cfg.area} · ${cfg.rating}</div>
          </div>
          <div class="slot">${cfg.nextSlot}</div>
        </div>
        <div class="bottom">
          <div class="zip-box">
            <input type="text" id="zipIn" placeholder="Tjek postnr." maxlength="4" aria-label="Tjek postnummer" />
            <span class="zip-res" id="zipRes">Indtast 4 cifre for at se om vi dækker dit område</span>
          </div>
          <a class="btn" href="tel:${cfg.phone.replace(/\s+/g, "")}">Ring ${cfg.phone}</a>
        </div>
      </div>
    `;

    const zipIn = shadow.getElementById("zipIn");
    const zipRes = shadow.getElementById("zipRes");
    zipIn.addEventListener("input", () => {
      const val = zipIn.value.replace(/\D/g, "");
      if (val.length < 4) {
        zipRes.textContent = "Indtast 4 cifre for at se om vi dækker dit område";
        return;
      }
      if (cfg.zips.includes(val) || (Number(val) >= 7400 && Number(val) <= 7899)) {
        zipRes.textContent = `Ja — vi dækker ${val} uden ekstra kørselstillæg.`;
      } else {
        zipRes.textContent = `${val} ligger uden for standardområdet — send en SMS for særpris.`;
      }
    });

    return {};
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-pulse]").forEach((el) => {
      if (!el.dataset.pbPulseMounted) {
        el.dataset.pbPulseMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandPulse = { mount };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount);
  else autoMount();
})();
