/**
 * SAINT Extension — Top 20 U.S. Trade Partners SVG World Map + Continent/Country Filters
 * CSP-safe (no external CDN). Sits above #live-tariffs-box inside #panel-tariffs.
 * Clicking a country pin (or changing Continent/Country) updates the live tariffs table below.
 */
(function (global) {
  "use strict";
  const SAINT = (global.SAINT = global.SAINT || {});
  const { escapeHtml } = SAINT.utils || {
    escapeHtml: (v) =>
      String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  };

  // Top 20 U.S. goods trading partners (Census / USTR reference snapshot)
  // x, y are equirectangular SVG coords inside viewBox="0 0 1000 500"
  const TOP_20 = [
    { rank: 1, code: "MX", name: "Mexico", continent: "North America", tradeB: 872.8, estRate: "0%–25% (USMCA)", x: 215, y: 192 },
    { rank: 2, code: "CA", name: "Canada", continent: "North America", tradeB: 719.5, estRate: "0%–25% (USMCA)", x: 225, y: 112 },
    { rank: 3, code: "CN", name: "China", continent: "Asia", tradeB: 414.7, estRate: "High (Sec. 301/232)", x: 785, y: 162 },
    { rank: 4, code: "TW", name: "Taiwan", continent: "Asia", tradeB: 256.1, estRate: "Check live HS", x: 836, y: 186 },
    { rank: 5, code: "DE", name: "Germany", continent: "Europe", tradeB: 239.2, estRate: "Check live HS", x: 526, y: 116 },
    { rank: 6, code: "JP", name: "Japan", continent: "Asia", tradeB: 228.0, estRate: "Check live HS", x: 884, y: 154 },
    { rank: 7, code: "VN", name: "Vietnam", continent: "Asia", tradeB: 209.5, estRate: "Check live HS", x: 798, y: 214 },
    { rank: 8, code: "KR", name: "South Korea", continent: "Asia", tradeB: 194.0, estRate: "KORUS / live HS", x: 854, y: 154 },
    { rank: 9, code: "GB", name: "United Kingdom", continent: "Europe", tradeB: 161.8, estRate: "Check live HS", x: 492, y: 110 },
    { rank: 10, code: "IN", name: "India", continent: "Asia", tradeB: 149.4, estRate: "Check live HS", x: 718, y: 198 },
    { rank: 11, code: "NL", name: "Netherlands", continent: "Europe", tradeB: 123.7, estRate: "Check live HS", x: 514, y: 109 },
    { rank: 12, code: "IE", name: "Ireland", continent: "Europe", tradeB: 119.7, estRate: "Check live HS", x: 477, y: 108 },
    { rank: 13, code: "IT", name: "Italy", continent: "Europe", tradeB: 108.6, estRate: "Check live HS", x: 534, y: 138 },
    { rank: 14, code: "FR", name: "France", continent: "Europe", tradeB: 103.4, estRate: "Check live HS", x: 505, y: 127 },
    { rank: 15, code: "BR", name: "Brazil", continent: "South America", tradeB: 92.0, estRate: "Check live HS", x: 356, y: 312 },
    { rank: 16, code: "SG", name: "Singapore", continent: "Asia", tradeB: 89.2, estRate: "Check live HS", x: 788, y: 246 },
    { rank: 17, code: "CH", name: "Switzerland", continent: "Europe", tradeB: 88.3, estRate: "Check live HS", x: 522, y: 126 },
    { rank: 18, code: "TH", name: "Thailand", continent: "Asia", tradeB: 81.0, estRate: "Check live HS", x: 778, y: 214 },
    { rank: 19, code: "MY", name: "Malaysia", continent: "Asia", tradeB: 80.2, estRate: "Check live HS", x: 784, y: 234 },
    { rank: 20, code: "BE", name: "Belgium", continent: "Europe", tradeB: 61.9, estRate: "Check live HS", x: 510, y: 116 },
  ];

  const CONTINENTS = ["All continents", "North America", "Europe", "Asia", "South America"];

  const state = {
    continent: "All continents",
    country: "",
    liveRates: {}, // optional cache: { CN: "19.4%" }
  };

  function triggerLiveTable(countryCode) {
    const sel = document.getElementById("lt-country");
    const form = document.getElementById("live-tariffs-form");
    if (sel) {
      if (countryCode && !Array.from(sel.options).some((o) => o.value === countryCode)) {
        const match = TOP_20.find((c) => c.code === countryCode);
        const opt = document.createElement("option");
        opt.value = countryCode;
        opt.textContent = match ? `${match.name} (${match.code})` : countryCode;
        sel.appendChild(opt);
      }
      sel.value = countryCode;
    }
    if (form && typeof Event === "function") {
      form.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
    }
  }

  function renderPins(svg) {
    const layer = svg.querySelector("#tm-pins");
    if (!layer) return;

    layer.innerHTML = TOP_20.map((p) => {
      const inCont = state.continent === "All continents" || p.continent === state.continent;
      const isSelected = state.country === p.code;
      const r = Math.max(5.5, Math.min(13, 4.5 + Math.sqrt(p.tradeB) * 0.25));
      const cls = [
        "tm-pin",
        inCont ? "tm-active" : "tm-dim",
        isSelected ? "tm-selected" : "",
      ].join(" ");
      return `
        <g class="${cls}" data-code="${escapeHtml(p.code)}" transform="translate(${p.x}, ${p.y})" tabindex="0" role="button" aria-label="${escapeHtml(p.name)} trade partner">
          <circle r="${r.toFixed(1)}" />
          <text y="${-(r + 4)}" text-anchor="middle">${escapeHtml(p.code)}</text>
        </g>
      `;
    }).join("");
  }

  function updateCountryDropdown(sel) {
    const list = state.continent === "All continents"
      ? TOP_20
      : TOP_20.filter((c) => c.continent === state.continent);

    sel.innerHTML =
      `<option value="">All top 20 partners</option>` +
      list.map((c) => `<option value="${escapeHtml(c.code)}" ${state.country === c.code ? "selected" : ""}>#${c.rank} ${escapeHtml(c.name)} (${escapeHtml(c.code)})</option>`).join("");
  }

  function mount() {
    const panel = document.getElementById("panel-tariffs");
    if (!panel || document.getElementById("trade-map-card")) return;

    const card = document.createElement("div");
    card.id = "trade-map-card";
    card.className = "card card-pad mt-4";
    card.innerHTML = `
      <div class="flex-between">
        <div>
          <h2 class="section-title" style="margin:0;">Top 20 U.S. Trade Partners Map</h2>
          <p class="muted" style="font-size:12px; margin:2px 0 0;">
            Hover any country pin for trade volume and tariff notes. Click a pin or filter below to load live duties.
          </p>
        </div>
        <div class="filters">
          <select class="input" id="tm-continent" aria-label="Filter by continent">
            ${CONTINENTS.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("")}
          </select>
          <select class="input" id="tm-country" aria-label="Filter by country"></select>
        </div>
      </div>

      <div class="tm-wrap mt-4">
        <svg id="tm-svg" viewBox="0 0 1000 500" role="img" aria-label="World map showing top 20 US trading partners">
          <rect width="1000" height="500" class="tm-ocean" rx="8" />
          <!-- Stylized continent silhouettes -->
          <g class="tm-land">
            <path d="M90,75 L300,60 L330,110 L265,155 L240,210 L215,245 L180,220 L150,170 L95,125 Z" />
            <path d="M245,255 L345,250 L405,310 L365,410 L315,455 L275,380 L255,315 Z" />
            <path d="M465,75 L590,70 L615,125 L555,155 L475,150 Z" />
            <path d="M470,165 L595,165 L635,245 L585,370 L535,385 L495,295 L460,225 Z" />
            <path d="M605,70 L895,70 L920,165 L860,245 L775,260 L710,240 L635,195 L605,135 Z" />
            <path d="M800,330 L925,325 L940,400 L865,425 L805,390 Z" />
          </g>
          <circle cx="205" cy="158" r="5" class="tm-us-dot" />
          <text x="205" y="148" text-anchor="middle" class="tm-us-label">USA</text>
          <g id="tm-pins"></g>
        </svg>
        <div id="tm-tooltip" class="tm-tooltip" hidden></div>
      </div>
    `;

    const liveBox = document.getElementById("live-tariffs-box");
    panel.insertBefore(card, liveBox || panel.firstChild);

    const contSel = card.querySelector("#tm-continent");
    const ctrySel = card.querySelector("#tm-country");
    const svg = card.querySelector("#tm-svg");
    const tooltip = card.querySelector("#tm-tooltip");
    const wrap = card.querySelector(".tm-wrap");

    updateCountryDropdown(ctrySel);
    renderPins(svg);

    contSel.addEventListener("change", () => {
      state.continent = contSel.value;
      if (state.country) {
        const hit = TOP_20.find((c) => c.code === state.country);
        if (hit && state.continent !== "All continents" && hit.continent !== state.continent) {
          state.country = "";
        }
      }
      updateCountryDropdown(ctrySel);
      renderPins(svg);
    });

    ctrySel.addEventListener("change", () => {
      state.country = ctrySel.value;
      renderPins(svg);
      triggerLiveTable(state.country);
    });

    function showTooltip(evt, code) {
      const p = TOP_20.find((c) => c.code === code);
      if (!p) return;
      const rate = state.liveRates[p.code] || p.estRate;
      tooltip.innerHTML = `
        <strong>#${p.rank} ${escapeHtml(p.name)} (${escapeHtml(p.code)})</strong>
        <div>${escapeHtml(p.continent)}</div>
        <div>Total goods trade: <strong>$${escapeHtml(String(p.tradeB))}B</strong></div>
        <div>Tariff: <strong>${escapeHtml(rate)}</strong></div>
      `;
      tooltip.hidden = false;
      const rect = wrap.getBoundingClientRect();
      const left = Math.min(rect.width - 210, Math.max(8, evt.clientX - rect.left + 12));
      const top = Math.max(8, evt.clientY - rect.top - 12);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    svg.addEventListener("mousemove", (e) => {
      const pin = e.target.closest(".tm-pin");
      if (!pin) {
        tooltip.hidden = true;
        return;
      }
      showTooltip(e, pin.dataset.code);
    });

    svg.addEventListener("mouseleave", () => {
      tooltip.hidden = true;
    });

    svg.addEventListener("click", (e) => {
      const pin = e.target.closest(".tm-pin");
      if (!pin) return;
      state.country = pin.dataset.code;
      ctrySel.value = state.country;
      renderPins(svg);
      triggerLiveTable(state.country);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  } else {
    mount();
  }
  SAINT.extensions = SAINT.extensions || {};
  SAINT.extensions.tradeMap = { mount, TOP_20 };
})(window);
