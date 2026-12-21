/*!
 * Play Brand Living Photo Brief v1.0 (Shadow DOM Mobile Photo & Scope Intake)
 * Stops tradesmen and auto workshops from wasting 45 minutes driving to inspect jobs.
 * Pure client-side preview + native Share API / SMS / Email brief. Zero server upload required.
 */
(function () {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (/\/(checkout|checkouts|cart|basket|my-account|account|login)(\/|$)/i.test(location.pathname)) return;

  const PRESETS = {
    toemrer: {
      eyebrow: "Hurtig fotovurdering · Spar kørsel & ventetid",
      title: "Send 2–3 mobilfotos — få svar samme dag",
      tags: ["Terrasse / Træværk", "Vinduer / Døre", "Køkken / Gulv", "Skade / Reparation"],
      hint: "Tag gerne 1 oversigtsbillede og 1 nærbillede. Billederne forlader ikke din enhed, før du selv sender."
    },
    vvs: {
      eyebrow: "VVS Fototjek · Hurtig fejlsøgning",
      title: "Vis os opgaven med 2 fotos fra mobilen",
      tags: ["Dryppende rør / vandlås", "Nyt armatur / toilet", "Varmepumpe / radiator", "Badeværelse"],
      hint: "Et skarpt billede af installationen gør at vi kan tage de rigtige reservedele med første gang."
    },
    auto: {
      eyebrow: "Bilpleje & Skadetjek · Uden værkstedsbesøg",
      title: "Send foto af lak, bule eller kabine",
      tags: ["Ridser / Lakkorrektion", "Bule / Parkeringsskade", "Keramisk Coating", "Kabine / Sæder"],
      hint: "Tag billedet i dagslys — så kan vi give en skarp pris uden at du skal køre forbi."
    }
  };

  function mount(host, userCfg) {
    if (!host) return null;
    const key = (userCfg && userCfg.preset) || host.dataset.preset || "toemrer";
    const preset = PRESETS[key] || PRESETS.toemrer;
    const cfg = Object.assign({
      business: host.dataset.business || "Din lokale fagmand",
      phone: host.dataset.phone || "",
      email: host.dataset.email || ""
    }, preset, userCfg || {});

    const shadow = host.shadowRoot || host.attachShadow({ mode: "open" });
    const state = { tagIdx: 0, files: [], zip: "", desc: "" };

    shadow.innerHTML = `
      <style>
        :host { display: block; font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .card {
          background: #FFFFFF; color: #151412; border: 1px solid rgba(21,20,18,0.10);
          border-radius: 20px; padding: 26px; box-shadow: 0 20px 44px rgba(0,0,0,0.06);
        }
        .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 0.14em; text-transform: uppercase; color: #B08D57; margin-bottom: 6px; }
        h3 { font-family: "Cormorant Garamond", Georgia, serif; font-size: 30px; font-weight: 500; line-height: 1.1; margin-bottom: 14px; }
        .pills { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 16px; }
        .pill {
          padding: 8px 13px; border-radius: 999px; font-size: 12.5px; font-weight: 500; cursor: pointer;
          border: 1px solid rgba(21,20,18,0.12); background: #F7F5F0; color: #151412;
        }
        .pill.active { background: #151412; color: #F7F5F0; border-color: #151412; }
        .drop {
          display: block; width: 100%;
          border: 1px solid rgba(21,20,18,0.16); background: #F7F5F0; border-radius: 16px;
          padding: 20px; text-align: center; cursor: pointer; transition: border-color 0.2s ease;
        }
        .drop:hover { border-color: #B08D57; }
        .drop-title { font-size: 14px; font-weight: 600; color: #151412; }
        .drop-sub { font-size: 12px; color: #666158; margin-top: 4px; }
        .thumbs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 12px; }
        .thumb { position: relative; aspect-ratio: 4/3; border-radius: 10px; overflow: hidden; border: 1px solid rgba(21,20,18,0.12); }
        .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
        .inputs { display: grid; grid-template-columns: 120px 1fr; gap: 10px; margin-top: 14px; }
        input {
          width: 100%; padding: 10px 12px; border-radius: 12px; font-size: 13.5px;
          border: 1px solid rgba(21,20,18,0.12); background: #F7F5F0; color: #151412; outline: none;
        }
        input:focus { border-color: #B08D57; background: #FFF; }
        .bar {
          margin-top: 18px; padding: 18px; border-radius: 16px; background: #151412; color: #F7F5F0;
          display: flex; flex-direction: column; gap: 10px;
        }
        .bar-text { font-size: 13px; color: rgba(247,245,240,0.82); }
        .ctas { display: flex; flex-wrap: wrap; gap: 8px; }
        .btn-main {
          padding: 10px 16px; border-radius: 999px; border: none; background: #B08D57; color: #151412;
          font-size: 13px; font-weight: 600; text-decoration: none; cursor: pointer;
        }
        .btn-sub {
          padding: 10px 14px; border-radius: 999px; border: 1px solid rgba(247,245,240,0.3);
          background: transparent; color: #F7F5F0; font-size: 13px; font-weight: 500; cursor: pointer;
        }
        .status { font-size: 12px; color: #D6BC8B; min-height: 16px; }
        @media (max-width: 560px) { .card { padding: 18px; } .inputs { grid-template-columns: 1fr; } }
        @media (prefers-reduced-motion: reduce) { .drop { transition: none; } }
      </style>
      <div class="card">
        <div class="eyebrow">${cfg.eyebrow}</div>
        <h3>${cfg.title}</h3>
        <div class="pills" id="tags"></div>
        <label class="drop" for="fileIn">
          <div class="drop-title">Tryk for at vælge eller tage 1–3 fotos</div>
          <div class="drop-sub">${cfg.hint}</div>
          <input type="file" id="fileIn" accept="image/*" multiple style="display:none;" />
        </label>
        <div class="thumbs" id="thumbs"></div>
        <div class="inputs">
          <input type="text" id="zip" placeholder="Postnr." maxlength="8" />
          <input type="text" id="desc" placeholder="Kort beskrivelse (f.eks. mål eller ønsket opstart)" maxlength="110" />
        </div>
        <div class="bar">
          <div class="bar-text" id="barText">Klar til at sende fotobrief til ${cfg.business}.</div>
          <div class="ctas">
            <button type="button" class="btn-main" id="shareBtn">Del fotos &amp; besked</button>
            <a class="btn-sub" id="smsBtn" href="#">Åbn SMS (${cfg.phone || "ring"})</a>
          </div>
          <div class="status" id="status">0 fotos valgt · Virker direkte fra iPhone &amp; Android</div>
        </div>
      </div>
    `;

    const tagsEl = shadow.getElementById("tags");
    const fileIn = shadow.getElementById("fileIn");
    const thumbsEl = shadow.getElementById("thumbs");
    const smsBtn = shadow.getElementById("smsBtn");
    const shareBtn = shadow.getElementById("shareBtn");
    const statusEl = shadow.getElementById("status");

    function buildText() {
      return `Hej ${cfg.business}, her er et fotobrief vedr. ${cfg.tags[state.tagIdx]}.` +
        (state.zip ? ` Postnr: ${state.zip}.` : "") +
        (state.desc ? ` Beskrivelse: ${state.desc}.` : "") +
        ` (${state.files.length} foto vedhæftet)`;
    }

    function updateLinks() {
      const txt = buildText();
      smsBtn.href = cfg.phone ? `sms:${cfg.phone.replace(/\s+/g, "")}?&body=${encodeURIComponent(txt)}` : "#";
      statusEl.textContent = `${state.files.length} foto${state.files.length === 1 ? "" : "s"} klar · ${cfg.tags[state.tagIdx]}`;
    }

    cfg.tags.forEach((t, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "pill" + (i === 0 ? " active" : "");
      b.textContent = t;
      b.onclick = () => {
        state.tagIdx = i;
        tagsEl.querySelectorAll(".pill").forEach((el, idx) => el.classList.toggle("active", idx === i));
        updateLinks();
      };
      tagsEl.appendChild(b);
    });

    fileIn.addEventListener("change", () => {
      state.files = Array.from(fileIn.files || []).slice(0, 3);
      thumbsEl.innerHTML = "";
      state.files.forEach((f) => {
        const div = document.createElement("div");
        div.className = "thumb";
        const img = document.createElement("img");
        img.src = URL.createObjectURL(f);
        img.alt = "Valgt foto";
        div.appendChild(img);
        thumbsEl.appendChild(div);
      });
      updateLinks();
    });

    shadow.getElementById("zip").addEventListener("input", (e) => { state.zip = e.target.value.trim(); updateLinks(); });
    shadow.getElementById("desc").addEventListener("input", (e) => { state.desc = e.target.value.trim(); updateLinks(); });

    shareBtn.addEventListener("click", async () => {
      const txt = buildText();
      if (navigator.share) {
        try {
          const payload = { title: `Fotobrief · ${cfg.business}`, text: txt };
          if (state.files.length && navigator.canShare && navigator.canShare({ files: state.files })) {
            payload.files = state.files;
          }
          await navigator.share(payload);
          statusEl.textContent = "Fotobrief delt — tak!";
          return;
        } catch {}
      }
      try {
        await navigator.clipboard.writeText(txt);
        statusEl.textContent = "Besked kopieret — åbn SMS eller e-mail og vedhæft dine fotos.";
      } catch {
        statusEl.textContent = txt;
      }
    });

    updateLinks();
    return { update: updateLinks };
  }

  function autoMount() {
    document.querySelectorAll("[data-pb-photo-brief]").forEach((el) => {
      if (!el.dataset.pbPhotoBriefMounted) {
        el.dataset.pbPhotoBriefMounted = "1";
        mount(el);
      }
    });
  }

  window.PlayBrandPhotoBrief = { mount, PRESETS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount);
  else autoMount();
})();
