(function (global) {
  "use strict";
  const SAINT = (global.SAINT = global.SAINT || {});
  const { escapeHtml } = SAINT.utils || {
    escapeHtml: (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  };

  async function searchHts(keyword) {
    const res = await fetch(`/api/hts-search?keyword=${encodeURIComponent(keyword)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  function mountLiveHts() {
    const panel = document.getElementById("panel-tariffs");
    if (!panel || document.getElementById("live-hts-box")) return;

    const box = document.createElement("div");
    box.id = "live-hts-box";
    box.className = "card card-pad mt-4";
    box.innerHTML = `
      <div class="flex-between">
        <div>
          <h2 class="section-title" style="margin:0;">Live USITC HTS Lookup</h2>
          <p class="muted" style="font-size:12px; margin:2px 0 0;">Queries official USITC schedule via <code>/api/hts-search</code> (base MFN/Special/Column 2 rates).</p>
        </div>
        <span class="chip chip-emerald">LIVE API</span>
      </div>
      <form id="live-hts-form" style="display:flex; gap:8px; margin-top:12px;">
        <input class="input" id="live-hts-q" placeholder="e.g. aluminum, 8481.80.90, steel bolts" required minlength="2" />
        <button type="submit" class="btn-primary">Search HTS</button>
      </form>
      <div id="live-hts-out" class="mt-4"></div>
    `;
    panel.insertBefore(box, panel.firstChild);

    box.querySelector("#live-hts-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const q = box.querySelector("#live-hts-q").value.trim();
      const out = box.querySelector("#live-hts-out");
      out.innerHTML = `<p class="muted">Searching USITC HTS…</p>`;
      try {
        const data = await searchHts(q);
        if (!data.results.length) {
          out.innerHTML = `<p class="muted">No HTS entries found for "${escapeHtml(q)}".</p>`;
          return;
        }
        out.innerHTML = `
          <div class="table-wrap">
            <table>
              <thead><tr><th>HTS No.</th><th>Description</th><th>General (MFN)</th><th>Special</th><th>Other (Col. 2)</th></tr></thead>
              <tbody>
                ${data.results.map((r) => `
                  <tr>
                    <td class="mono">${escapeHtml(r.htsno || "—")}</td>
                    <td>${escapeHtml(r.description)}</td>
                    <td class="mono">${escapeHtml(r.general)}</td>
                    <td class="mono">${escapeHtml(r.special)}</td>
                    <td class="mono">${escapeHtml(r.other)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>`;
            } catch (err) {
        out.innerHTML = `<p class="muted">Live lookup failed: ${escapeHtml(err.message)} (open <code>/api/hts-search?keyword=${escapeHtml(q)}</code> to inspect).</p>`;
      }

    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountLiveHts, { once: true });
  } else {
    mountLiveHts();
  }
  SAINT.extensions = SAINT.extensions || {};
  SAINT.extensions.liveHts = { searchHts };
})(window);
