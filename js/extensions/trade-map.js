(function () {
  const PARTNERS = [
    { iso: "MX", name: "Mexico", continent: "North America", trade: "$872.8B" },
    { iso: "CA", name: "Canada", continent: "North America", trade: "$719.5B" },
    { iso: "CN", name: "China", continent: "Asia", trade: "$414.7B" },
    { iso: "TW", name: "Taiwan", continent: "Asia", trade: "$256.1B" },
    { iso: "DE", name: "Germany", continent: "Europe", trade: "$239.2B" },
    { iso: "JP", name: "Japan", continent: "Asia", trade: "$228.0B" },
    { iso: "VN", name: "Vietnam", continent: "Asia", trade: "$209.5B" },
    { iso: "KR", name: "South Korea", continent: "Asia", trade: "$194.0B" },
    { iso: "GB", name: "United Kingdom", continent: "Europe", trade: "$161.8B" },
    { iso: "IN", name: "India", continent: "Asia", trade: "$149.4B" },
    { iso: "NL", name: "Netherlands", continent: "Europe", trade: "$123.7B" },
    { iso: "IE", name: "Ireland", continent: "Europe", trade: "$119.7B" },
    { iso: "IT", name: "Italy", continent: "Europe", trade: "$108.6B" },
    { iso: "FR", name: "France", continent: "Europe", trade: "$103.4B" },
    { iso: "BR", name: "Brazil", continent: "South America", trade: "$92.0B" },
    { iso: "SG", name: "Singapore", continent: "Asia", trade: "$89.2B" },
    { iso: "CH", name: "Switzerland", continent: "Europe", trade: "$88.3B" },
    { iso: "TH", name: "Thailand", continent: "Asia", trade: "$81.0B" },
    { iso: "MY", name: "Malaysia", continent: "Asia", trade: "$80.2B" },
    { iso: "BE", name: "Belgium", continent: "Europe", trade: "$61.9B" }
  ];

  const CONTINENTS = ["ALL", "North America", "South America", "Europe", "Asia"];

  function findTariffsMountPoint() {
    const liveBox = document.getElementById("live-tariffs-box");
    if (liveBox && liveBox.parentElement) return { parent: liveBox.parentElement, before: liveBox };
    const panel =
      document.getElementById("panel-tariffs") ||
      document.getElementById("tariffs-panel") ||
      document.querySelector('[data-panel="tariffs"]');
    if (panel) return { parent: panel, before: panel.firstChild };
    return null;
  }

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

  function buildCard() {
    const card = document.createElement("section");
    card.id = "saint-world-map-card";
    Object.assign(card.style, {
      background: "#FFFFFF",
      border: "1px solid #DFE5EA",
      borderRadius: "8px",
      padding: "16px",
      margin: "16px 0"
    });

    const header = document.createElement("div");
    Object.assign(header.style, {
      display: "flex",
      flexWrap: "wrap",
      alignItems: "center",
      justifyContent: "space-between",
      gap: "12px",
      marginBottom: "12px"
    });

    const title = document.createElement("h3");
    title.textContent = "Top 20 U.S. Trade Partners & Tariffs";
    Object.assign(title.style, { margin: "0", fontSize: "16px", color: "#333E48" });

    const controls = document.createElement("div");
    Object.assign(controls.style, { display: "flex", gap: "8px", flexWrap: "wrap" });

    const contSel = document.createElement("select");
    contSel.id = "trade-map-continent";
    CONTINENTS.forEach((c) => {
      const opt = document.createElement("option");
      opt.value = c;
      opt.textContent = c === "ALL" ? "All Continents" : c;
      contSel.appendChild(opt);
    });

    const ctrySel = document.createElement("select");
    ctrySel.id = "trade-map-country";
    const allOpt = document.createElement("option");
    allOpt.value = "ALL";
    allOpt.textContent = "All Countries (Top 20)";
    ctrySel.appendChild(allOpt);
    PARTNERS.forEach((p) => {
      const opt = document.createElement("option");
      opt.value = p.iso;
      opt.textContent = `${p.name} (${p.trade})`;
      ctrySel.appendChild(opt);
    });

    [contSel, ctrySel].forEach((sel) => {
      Object.assign(sel.style, {
        padding: "6px 10px",
        border: "1px solid #C9D3DC",
        borderRadius: "4px",
        fontSize: "13px",
        color: "#333E48",
        background: "#FFFFFF"
      });
    });

    controls.append(contSel, ctrySel);
    header.append(title, controls);

    const mapWrap = document.createElement("div");
    mapWrap.id = "saint-world-map-svg";
    mapWrap.style.width = "100%";
    mapWrap.style.overflow = "hidden";
    mapWrap.style.borderRadius = "6px";
    mapWrap.style.background = "#F7F9FA";

    card.append(header, mapWrap);
    return { card, mapWrap, contSel, ctrySel };
  }

  async function mountRealWorldMap() {
    if (document.getElementById("saint-world-map-card")) return true;
    const target = findTariffsMountPoint();
    if (!target) return false;

    const { card, mapWrap, contSel, ctrySel } = buildCard();
    target.parent.insertBefore(card, target.before);

    try {
      const res = await fetch("images/world.svg");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      mapWrap.innerHTML = await res.text();
    } catch (err) {
      mapWrap.innerHTML = `<p style="padding:16px;margin:0;color:#333E48;">Could not load images/world.svg (${err.message}). Verify the file is committed at images/world.svg.</p>`;
      return true;
    }

    const svg = mapWrap.querySelector("svg");
    if (!svg) return true;
    svg.style.width = "100%";
    svg.style.height = "auto";
    svg.style.display = "block";

    svg.querySelectorAll("path, polygon").forEach((el) => {
      el.style.fill = "#DFE5EA";
      el.style.stroke = "#FFFFFF";
      el.style.strokeWidth = "0.5";
      el.style.transition = "fill 0.15s ease";
    });

    findCountryEls(svg, "US", "United States").forEach((el) => {
      el.style.fill = "#333E48";
    });

    const tip = ensureTooltip();

    function paint() {
      const cont = contSel.value;
      const isoFilter = ctrySel.value;
      PARTNERS.forEach((p) => {
        const active = (cont === "ALL" || p.continent === cont) && (isoFilter === "ALL" || p.iso === isoFilter);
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
          const liveRate = window.__saintLiveTariffByIso?.[p.iso] || "Live via USITC/Census";
          tip.innerHTML = `<strong>${p.name}</strong> (${p.iso})<br>U.S. trade: ${p.trade}<br>Tariff: ${liveRate}`;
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
          ctrySel.value = p.iso;
          ctrySel.dispatchEvent(new Event("change"));
        });
      });
    });

    contSel.addEventListener("change", () => {
      ctrySel.value = "ALL";
      paint();
    });
    ctrySel.addEventListener("change", paint);
    paint();
    return true;
  }

  function boot() {
    mountRealWorldMap().then((done) => {
      if (done) return;
      const obs = new MutationObserver(() => {
        mountRealWorldMap().then((ok) => ok && obs.disconnect());
      });
      obs.observe(document.body, { childList: true, subtree: true });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
