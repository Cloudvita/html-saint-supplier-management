(function () {
  const PARTNERS = [
    { iso: "MX", name: "Mexico", continent: "North America", trade: "$872.8B", tariff: "Live via USITC/Census" },
    { iso: "CA", name: "Canada", continent: "North America", trade: "$719.5B", tariff: "Live via USITC/Census" },
    { iso: "CN", name: "China", continent: "Asia", trade: "$414.7B", tariff: "Live via USITC/Census" },
    { iso: "TW", name: "Taiwan", continent: "Asia", trade: "$256.1B", tariff: "Live via USITC/Census" },
    { iso: "DE", name: "Germany", continent: "Europe", trade: "$239.2B", tariff: "Live via USITC/Census" },
    { iso: "JP", name: "Japan", continent: "Asia", trade: "$228.0B", tariff: "Live via USITC/Census" },
    { iso: "VN", name: "Vietnam", continent: "Asia", trade: "$209.5B", tariff: "Live via USITC/Census" },
    { iso: "KR", name: "South Korea", continent: "Asia", trade: "$194.0B", tariff: "Live via USITC/Census" },
    { iso: "GB", name: "United Kingdom", continent: "Europe", trade: "$161.8B", tariff: "Live via USITC/Census" },
    { iso: "IN", name: "India", continent: "Asia", trade: "$149.4B", tariff: "Live via USITC/Census" },
    { iso: "NL", name: "Netherlands", continent: "Europe", trade: "$123.7B", tariff: "Live via USITC/Census" },
    { iso: "IE", name: "Ireland", continent: "Europe", trade: "$119.7B", tariff: "Live via USITC/Census" },
    { iso: "IT", name: "Italy", continent: "Europe", trade: "$108.6B", tariff: "Live via USITC/Census" },
    { iso: "FR", name: "France", continent: "Europe", trade: "$103.4B", tariff: "Live via USITC/Census" },
    { iso: "BR", name: "Brazil", continent: "South America", trade: "$92.0B", tariff: "Live via USITC/Census" },
    { iso: "SG", name: "Singapore", continent: "Asia", trade: "$89.2B", tariff: "Live via USITC/Census" },
    { iso: "CH", name: "Switzerland", continent: "Europe", trade: "$88.3B", tariff: "Live via USITC/Census" },
    { iso: "TH", name: "Thailand", continent: "Asia", trade: "$81.0B", tariff: "Live via USITC/Census" },
    { iso: "MY", name: "Malaysia", continent: "Asia", trade: "$80.2B", tariff: "Live via USITC/Census" },
    { iso: "BE", name: "Belgium", continent: "Europe", trade: "$61.9B", tariff: "Live via USITC/Census" }
  ];

  const byIso = Object.fromEntries(PARTNERS.map((p) => [p.iso, p]));

  function ensureTooltip() {
    let tip = document.getElementById("saint-map-tooltip");
    if (!tip) {
      tip = document.createElement("div");
      tip.id = "saint-map-tooltip";
      Object.assign(tip.style, {
        position: "fixed",
        pointerEvents: "none",
        zIndex: "9999",
        display: "none",
        background: "#333E48",
        color: "#FFFFFF",
        padding: "8px 12px",
        borderRadius: "6px",
        fontSize: "12px",
        lineHeight: "1.4",
        boxShadow: "0 4px 12px rgba(0,0,0,0.2)"
      });
      document.body.appendChild(tip);
    }
    return tip;
  }

  function findCountryEls(svg, iso, name) {
    const byId = svg.querySelectorAll(`[id="${iso}"], [data-id="${iso}"]`);
    if (byId.length) return Array.from(byId);
    return Array.from(svg.querySelectorAll(`path[name="${name}"], path[class="${name}"]`));
  }

  async function mountRealWorldMap() {
    const container = document.getElementById("saint-world-map-svg");
    if (!container) return;

    try {
      const res = await fetch("images/world.svg");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      container.innerHTML = await res.text();
    } catch (err) {
      container.innerHTML = `<p style="padding:16px;color:#333E48;">Could not load images/world.svg (${err.message}).</p>`;
      return;
    }

    const svg = container.querySelector("svg");
    if (!svg) return;
    svg.style.width = "100%";
    svg.style.height = "auto";
    svg.style.display = "block";
    svg.style.background = "#F7F9FA";

    // Base style for all land masses
    svg.querySelectorAll("path, polygon").forEach((el) => {
      el.style.fill = "#DFE5EA";
      el.style.stroke = "#FFFFFF";
      el.style.strokeWidth = "0.5";
      el.style.transition = "fill 0.15s ease";
    });

    // Highlight USA subtly as the reference hub
    findCountryEls(svg, "US", "United States").forEach((el) => {
      el.style.fill = "#333E48";
    });

    const tip = ensureTooltip();
    const contSel = document.getElementById("trade-map-continent");
    const ctrySel = document.getElementById("trade-map-country");

    function paint() {
      const cont = contSel ? contSel.value : "ALL";
      const isoFilter = ctrySel ? ctrySel.value : "ALL";

      PARTNERS.forEach((p) => {
        const matchCont = cont === "ALL" || p.continent === cont;
        const matchCtry = isoFilter === "ALL" || p.iso === isoFilter;
        const active = matchCont && matchCtry;
        const fill = active ? (isoFilter === p.iso ? "#E87A00" : "#FF9900") : "#C9D3DC";

        findCountryEls(svg, p.iso, p.name).forEach((el) => {
          el.style.fill = fill;
          el.style.cursor = active ? "pointer" : "default";
        });
      });
    }

    PARTNERS.forEach((p) => {
      findCountryEls(svg, p.iso, p.name).forEach((el) => {
        el.addEventListener("mouseenter", () => {
          const liveRate = window.__saintLiveTariffByIso?.[p.iso] || p.tariff;
          tip.innerHTML =
            `<strong>${p.name}</strong> (${p.iso})<br>` +
            `U.S. trade: ${p.trade}<br>` +
            `Tariff: ${liveRate}`;
          tip.style.display = "block";
        });
        el.addEventListener("mousemove", (e) => {
          tip.style.left = `${e.clientX + 14}px`;
          tip.style.top = `${e.clientY + 14}px`;
        });
        el.addEventListener("mouseleave", () => {
          tip.style.display = "none";
        });
        el.addEventListener("click", () => {
          if (ctrySel) {
            ctrySel.value = p.iso;
            ctrySel.dispatchEvent(new Event("change"));
          }
        });
      });
    });

    if (contSel) contSel.addEventListener("change", paint);
    if (ctrySel) ctrySel.addEventListener("change", paint);
    paint();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountRealWorldMap);
  } else {
    mountRealWorldMap();
  }
})();
