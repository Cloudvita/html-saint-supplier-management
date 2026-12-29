/**
 * SAINT Extension — Live U.S. Trade Tariffs Lookup
 * Calls /api/trade-tariffs (Census realized effective duties by country/industry/HS)
 * and /api/hts-search (USITC official base MFN/Special/Col 2 rates).
 */
(function (global) {
  "use strict";
  const SAINT = (global.SAINT = global.SAINT || {});
  const { escapeHtml } = SAINT.utils || {
    escapeHtml: (v) =>
      String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  };

  const COUNTRIES = [
    ["CN", "China"], ["MX", "Mexico"], ["CA", "Canada"], ["DE", "Germany"],
    ["JP", "Japan"], ["KR", "South Korea"], ["TW", "Taiwan"], ["VN", "Vietnam"],
    ["IN", "India"], ["GB", "United Kingdom"], ["IT", "Italy"],
  ];

  const INDUSTRIES = [
    "Information Technology",
    "Manufacturing",
    "Retail",
    "Industrial Engineering",
    "Supply chain",
    "Port Based Industry",
    "Others",
  ];

  function fmtUsd(n) {
    return "$" + Math.round(Number(n) || 0).toLocaleString();
  }

  function mountLiveTariffs() {
    const panel = document.getElementById("panel-tariffs");
    if (!panel || document.getElementById("live-tariffs-box")) return;

    const box = document.createElement("div");
    box.id = "live-tariffs-box";
    box.className = "card card-pad mt-4";
    box.innerHTML = `
      <div class="flex-between">
        <div>
          <h2 class="section-title" style="margin:0;">Live U.S. Trade Duties (Census + USITC)</h2>
          <p class="muted" style="font-size:12px; margin:2px 0 0;">
            Filter by country, industry type, or HS code. Shows latest published monthly effective duty rates.
          </p>
        </div>
        <span class="chip chip-emerald">LIVE API</span>
      </div>

      <form id="live-tariffs-form" class="grid grid-4 mt-4" style="align-items:end;">
        <div>
          <label class="label" for="lt-country">Country</label>
          <select class="input" id="lt-country">
            <option value="">All countries</option>
            ${COUNTRIES.map(([code, name]) => `<option value="${code}">${escapeHtml(name)} (${code})</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="label" for="lt-industry">Industry Type</label>
          <select class="input" id="lt-industry">
            <option value="">Any industry</option>
            ${INDUSTRIES.map((i) => `<option value="${escapeHtml(i)}">${escapeHtml(i)}</option>`).join("")}
          </select>
        </div>
        <div>
          <label class="label" for="lt-hs">HS Code (optional)</label>
          <input class="input" id="lt-hs" placeholder="e.g. 8481, 8471, 62" maxlength="10" />
        </div>
        <div>
          <button type="submit" class="btn-primary" style="width:100%;">Fetch live duties</button>
        </div>
      </form>

      <div id="live-tariffs-out" class="mt-4"></div>
    `;

    panel.insertBefore(box, panel.firstChild);

    const form = box.querySelector("#live-tariffs-form");
    const out = box.querySelector("#live-tariffs-out");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const country = box.querySelector("#lt-country").value;
      const industry = box.querySelector("#lt-industry").value;
      const hs = box.querySelector("#lt-hs").value.trim();

      const params = new URLSearchParams();
      if (country) params.set("country", country);
      if (industry) params.set("industry", industry);
      if (hs) params.set("hs", hs);

      out.innerHTML = `<p class="muted">Fetching U.S. Census trade duties…</p>`;

      try {
        const res = await fetch(`/api/trade-tariffs?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();

        if (!data.results || !data.results.length) {
          out.innerHTML = `<p class="muted">No matching Census duty records found. Try clearing one filter.</p>`;
          return;
        }

        out.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>HS Code</th><th>Goods Description</th><th>Country</th>
                  <th>Import Value</th><th>Duty Paid</th><th>Effective Rate</th>
                </tr>
              </thead>
              <tbody>
                ${data.results.map((r) => `
                  <tr>
                    <td class="mono">${escapeHtml(r.hsCode)}</td>
                    <td>${escapeHtml(r.description)}</td>
                    <td>${escapeHtml(r.countryName)}</td>
                    <td class="mono">${escapeHtml(fmtUsd(r.importValueUsd))}</td>
                    <td class="mono">${escapeHtml(fmtUsd(r.dutyPaidUsd))}</td>
                    <td class="mono"><strong>${escapeHtml(String(r.effectiveRatePct))}%</strong></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>
        `;
      } catch (err) {
        out.innerHTML = `<p class="muted">Lookup failed: ${escapeHtml(err.message)}. Check <code>/api/trade-tariffs?${escapeHtml(params.toString())}</code> in a new tab.</p>`;
      }
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountLiveTariffs, { once: true });
  } else {
    mountLiveTariffs();
  }

  SAINT.extensions = SAINT.extensions || {};
  SAINT.extensions.liveTariffs = { init: mountLiveTariffs };
})(window);
