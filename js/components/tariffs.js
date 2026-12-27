/**
 * SAINT.components.tariffs — Tariffs panel: HS code / origin rate lookup,
 * landed cost estimator, and supplier tariff exposure table.
 *
 * STATIC DEMO NOTICE
 * ------------------
 * Because this build sets CSP `connect-src 'none'`, all tariff rates and
 * supplier HS/origin mappings below are local DEMO fixtures (clearly labeled
 * in the UI). In production, replace `TARIFF_SCHEDULE` and `SUPPLIER_MAPPINGS`
 * with server-side feeds from:
 *   - USITC Harmonized Tariff Schedule (HTS) REST API
 *   - U.S. Census Bureau International Trade Data API
 *   - World Bank WITS (World Integrated Trade Solution) API
 *
 * All listeners are delegated on the mount container and bound once in init().
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  SAINT.components = SAINT.components || {};
  const { escapeHtml, debounce } = SAINT.utils;

  /* ------------------------------------------------------------------ */
  /* Demo tariff schedule (illustrative only — NOT authoritative HTS)    */
  /* ------------------------------------------------------------------ */

  const TARIFF_SCHEDULE = Object.freeze([
    {
      id: "hs-848180-cn",
      hsCode: "8481.80.90",
      description: "Industrial valves, taps & MRO flow-control parts",
      origin: "CN",
      mfnRate: 2.0,
      extraRate: 25.0,
      extraLabel: "Sec. 301",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-731815-cn",
      hsCode: "7318.15.80",
      description: "Threaded steel fasteners, bolts & industrial hardware",
      origin: "CN",
      mfnRate: 8.5,
      extraRate: 25.0,
      extraLabel: "Sec. 232 / 301",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-731815-mx",
      hsCode: "7318.15.80",
      description: "Threaded steel fasteners, bolts & industrial hardware",
      origin: "MX",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "USMCA (est.)",
      reciprocalRate: 0.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-850440-tw",
      hsCode: "8504.40.95",
      description: "Power supplies, rectifiers & server rack power modules",
      origin: "TW",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-847150-vn",
      hsCode: "8471.50.01",
      description: "Data center compute & network processing units",
      origin: "VN",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-290511-de",
      hsCode: "2905.11.20",
      description: "Specialty industrial alcohols & process chemicals",
      origin: "DE",
      mfnRate: 5.5,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-392310-ca",
      hsCode: "3923.10.90",
      description: "Plastic industrial cartons, totes & packaging crates",
      origin: "CA",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "USMCA (est.)",
      reciprocalRate: 0.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-848310-jp",
      hsCode: "8483.10.50",
      description: "Precision machined shafts, gears & drive components",
      origin: "JP",
      mfnRate: 2.5,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-848210-kr",
      hsCode: "8482.10.50",
      description: "Ball bearings & precision rolling-element assemblies",
      origin: "KR",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "KORUS (est.)",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-481910-in",
      hsCode: "4819.10.00",
      description: "Corrugated paperboard boxes & protective shipping cartons",
      origin: "IN",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 10.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
    {
      id: "hs-990388-us",
      hsCode: "SERVICE/DOM",
      description: "Domestic software, services or US-origin supply (no import duty)",
      origin: "US",
      mfnRate: 0.0,
      extraRate: 0.0,
      extraLabel: "—",
      reciprocalRate: 0.0,
      effectiveDate: "2026-01-01",
      source: "demo",
    },
  ]);

  /* Demo mapping of seeded supplier legal names -> representative HS/origin profile */
  const SUPPLIER_MAPPINGS = {
    "Acme Industrial Supply Inc": { scheduleId: "hs-848180-cn", annualSpend: 480000 },
    "Global Precision Components Ltd": { scheduleId: "hs-731815-cn", annualSpend: 620000 },
    "Vertex Chemical Solutions Inc": { scheduleId: "hs-290511-de", annualSpend: 310000 },
    "Silverline Packaging Co": { scheduleId: "hs-392310-ca", annualSpend: 215000 },
    "Orchard Data Centers Inc": { scheduleId: "hs-850440-tw", annualSpend: 540000 },
    "Northwind Logistics LLC": { scheduleId: "hs-990388-us", annualSpend: 290000 },
    "Bluepeak Software Corp": { scheduleId: "hs-990388-us", annualSpend: 390000 },
    "Cedar Ridge Facilities Services": { scheduleId: "hs-990388-us", annualSpend: 180000 },
    "Harbor Point Consulting Partners": { scheduleId: "hs-990388-us", annualSpend: 260000 },
    "Meridian Staffing Group LLC": { scheduleId: "hs-990388-us", annualSpend: 340000 },
  };

  /* Fallback demo mapping by UNSPSC segment prefix for newly added suppliers */
  const CATEGORY_FALLBACK = {
    "12": "hs-290511-de",
    "14": "hs-481910-in",
    "23": "hs-848180-cn",
    "24": "hs-392310-ca",
    "31": "hs-731815-mx",
    "43": "hs-847150-vn",
  };

  function byId(id) {
    return TARIFF_SCHEDULE.find((t) => t.id === id) || null;
  }

  function effectiveRate(entry) {
    return Number((entry.mfnRate + entry.extraRate + entry.reciprocalRate).toFixed(2));
  }

  function riskLevelForRate(rate) {
    if (rate >= 30) return "CRITICAL";
    if (rate >= 15) return "HIGH";
    if (rate > 0) return "MODERATE";
    return "LOW";
  }

  function countryLabel(code) {
    const vocab = SAINT.ontology && SAINT.ontology.VOCAB && SAINT.ontology.VOCAB.countryIso;
    return vocab ? vocab.labelOf(code) : code;
  }

  function riskChipClass(level) {
    const vocab = SAINT.ontology && SAINT.ontology.VOCAB && SAINT.ontology.VOCAB.tariffRiskLevel;
    return vocab ? vocab.chipOf(level) : "chip-slate";
  }

  function fmtMoney(n) {
    return "$" + Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function fmtMoneyShort(n) {
    return "$" + Math.round(Number(n || 0)).toLocaleString();
  }

  function fmtPct(n) {
    return Number(n || 0).toFixed(2).replace(/\.00$/, "") + "%";
  }

  function resolveSupplierTariff(supplier) {
    const exact = SUPPLIER_MAPPINGS[supplier.legalName];
    if (exact) {
      const schedule = byId(exact.scheduleId);
      if (schedule) {
        return { schedule, annualSpend: exact.annualSpend, mappingBasis: "demo-seeded" };
      }
    }
    const segPrefix = supplier.categoryCode ? String(supplier.categoryCode).slice(0, 2) : "";
    const fallbackId = CATEGORY_FALLBACK[segPrefix];
    if (fallbackId) {
      const schedule = byId(fallbackId);
      if (schedule) {
        return { schedule, annualSpend: 100000, mappingBasis: "inferred-category" };
      }
    }
    return { schedule: byId("hs-990388-us"), annualSpend: 0, mappingBasis: "unmapped" };
  }

  const state = {
    query: "",
    origin: "",
    riskFilter: "",
    estScheduleId: "hs-848180-cn",
    estValue: 50000,
    estFreight: 3200,
    estQty: 1000,
  };

  function computeEstimator() {
    const entry = byId(state.estScheduleId) || TARIFF_SCHEDULE[0];
    const value = Math.max(0, Number(state.estValue) || 0);
    const freight = Math.max(0, Number(state.estFreight) || 0);
    const qty = Math.max(1, Number(state.estQty) || 1);

    const mfnDuty = value * (entry.mfnRate / 100);
    const extraDuty = value * ((entry.extraRate + entry.reciprocalRate) / 100);
    const totalDuty = mfnDuty + extraDuty;
    const totalRate = effectiveRate(entry);
    const landedTotal = value + freight + totalDuty;
    const landedPerUnit = landedTotal / qty;

    return { entry, value, freight, qty, mfnDuty, extraDuty, totalDuty, totalRate, landedTotal, landedPerUnit };
  }

  function renderOriginOptions() {
    const vocab = SAINT.ontology && SAINT.ontology.VOCAB && SAINT.ontology.VOCAB.countryIso;
    const entries = vocab
      ? vocab.entries
      : Array.from(new Set(TARIFF_SCHEDULE.map((t) => t.origin))).map((code) => ({ code, label: code }));
    return entries
      .map(
        (e) =>
          `<option value="${escapeHtml(e.code)}" ${state.origin === e.code ? "selected" : ""}>${escapeHtml(e.code)} — ${escapeHtml(e.label)}</option>`
      )
      .join("");
  }

  function renderEstimatorOptions() {
    return TARIFF_SCHEDULE.map(
      (t) =>
        `<option value="${escapeHtml(t.id)}" ${state.estScheduleId === t.id ? "selected" : ""}>${escapeHtml(t.hsCode)} · ${escapeHtml(t.origin)} (${escapeHtml(fmtPct(effectiveRate(t)))}) — ${escapeHtml(t.description)}</option>`
    ).join("");
  }

  function renderKpis(mappedSuppliers) {
    const physical = mappedSuppliers.filter((m) => m.schedule && m.schedule.hsCode !== "SERVICE/DOM");
    const totalDutyExposure = mappedSuppliers.reduce((sum, m) => sum + m.estimatedDuty, 0);
    const avgRate =
      physical.length > 0
        ? physical.reduce((sum, m) => sum + effectiveRate(m.schedule), 0) / physical.length
        : 0;
    const highRiskCount = mappedSuppliers.filter((m) => m.risk === "HIGH" || m.risk === "CRITICAL").length;

    return `
      <div class="grid grid-4 mt-4">
        <div class="card card-pad">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Mapped Suppliers</div>
          <div style="font-size:22px; font-weight:700; margin-top:4px;">${physical.length} <span class="muted" style="font-size:12px; font-weight:400;">of ${mappedSuppliers.length} total</span></div>
        </div>
        <div class="card card-pad">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Avg. Import Duty Rate</div>
          <div style="font-size:22px; font-weight:700; margin-top:4px;">${escapeHtml(fmtPct(avgRate))}</div>
        </div>
        <div class="card card-pad">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Est. Annual Duty Exposure</div>
          <div style="font-size:22px; font-weight:700; margin-top:4px;">${escapeHtml(fmtMoneyShort(totalDutyExposure))}</div>
        </div>
        <div class="card card-pad">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">High / Critical Risk</div>
          <div style="font-size:22px; font-weight:700; margin-top:4px;">${highRiskCount}</div>
        </div>
      </div>
    `;
  }

  function filteredSchedule() {
    const q = state.query.trim().toLowerCase();
    return TARIFF_SCHEDULE.filter((t) => {
      if (state.origin && t.origin !== state.origin) return false;
      if (!q) return true;
      return [t.hsCode, t.description, t.origin, countryLabel(t.origin), t.extraLabel].some((field) =>
        String(field || "").toLowerCase().includes(q)
      );
    });
  }

  function renderScheduleTable(rows) {
    if (rows.length === 0) {
      return `<div class="card empty">No HS codes match your current search or origin filter.</div>`;
    }
    return `
      <div class="card" style="overflow:hidden;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>HS Code</th><th>Product Description</th><th>Origin</th>
                <th>MFN</th><th>Sec. 301/232</th><th>Reciprocal</th>
                <th>Effective</th><th>Risk</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${rows
                .map((t) => {
                  const eff = effectiveRate(t);
                  const risk = riskLevelForRate(eff);
                  return `
                    <tr class="row-hover">
                      <td class="mono">${escapeHtml(t.hsCode)}</td>
                      <td>${escapeHtml(t.description)}</td>
                      <td><span class="mono">${escapeHtml(t.origin)}</span> <span class="muted" style="font-size:11px;">${escapeHtml(countryLabel(t.origin))}</span></td>
                      <td class="mono">${escapeHtml(fmtPct(t.mfnRate))}</td>
                      <td class="mono">${escapeHtml(fmtPct(t.extraRate))}${t.extraLabel && t.extraLabel !== "—" ? `<div class="muted" style="font-size:10px;">${escapeHtml(t.extraLabel)}</div>` : ""}</td>
                      <td class="mono">${escapeHtml(fmtPct(t.reciprocalRate))}</td>
                      <td class="mono" style="font-weight:700;">${escapeHtml(fmtPct(eff))}</td>
                      <td><span class="chip ${riskChipClass(risk)}">${escapeHtml(risk)}</span></td>
                      <td>
                        <button type="button" class="btn-ghost btn-sm" data-action="use-schedule" data-id="${escapeHtml(t.id)}">Estimate</button>
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderEstimatorBody(calc) {
    const risk = riskLevelForRate(calc.totalRate);
    return `
      <div class="grid grid-3 mt-4" style="gap:12px;">
        <div class="card card-pad" style="background:var(--slate-50);">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Duty Breakdown</div>
          <div class="mt-2" style="font-size:13px; display:flex; justify-content:space-between;">
            <span>Base MFN (${escapeHtml(fmtPct(calc.entry.mfnRate))})</span>
            <span class="mono">${escapeHtml(fmtMoney(calc.mfnDuty))}</span>
          </div>
          <div class="mt-2" style="font-size:13px; display:flex; justify-content:space-between;">
            <span>Additional + Reciprocal (${escapeHtml(fmtPct(calc.entry.extraRate + calc.entry.reciprocalRate))})</span>
            <span class="mono">${escapeHtml(fmtMoney(calc.extraDuty))}</span>
          </div>
          <div class="mt-2" style="font-size:14px; font-weight:700; display:flex; justify-content:space-between; border-top:1px solid var(--slate-200); padding-top:8px;">
            <span>Total Duty (${escapeHtml(fmtPct(calc.totalRate))})</span>
            <span class="mono">${escapeHtml(fmtMoney(calc.totalDuty))}</span>
          </div>
        </div>
        <div class="card card-pad" style="background:var(--slate-50);">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Estimated Total Landed Cost</div>
          <div style="font-size:24px; font-weight:700; margin-top:6px;">${escapeHtml(fmtMoney(calc.landedTotal))}</div>
          <div class="muted mt-2" style="font-size:12px;">
            Goods ${escapeHtml(fmtMoney(calc.value))} + Freight/Ins. ${escapeHtml(fmtMoney(calc.freight))} + Duty ${escapeHtml(fmtMoney(calc.totalDuty))}
          </div>
        </div>
        <div class="card card-pad" style="background:var(--slate-50);">
          <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase;">Per-Unit Cost &amp; Risk</div>
          <div style="font-size:24px; font-weight:700; margin-top:6px;">${escapeHtml(fmtMoney(calc.landedPerUnit))} <span class="muted" style="font-size:12px; font-weight:400;">/ unit</span></div>
          <div class="mt-2">
            <span class="chip ${riskChipClass(risk)}">${escapeHtml(risk)} TARIFF RISK</span>
            <span class="muted" style="font-size:11px; margin-left:6px;">Effective ${escapeHtml(calc.entry.effectiveDate)}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderSupplierExposureTable(mappedSuppliers) {
    const filtered = state.riskFilter
      ? mappedSuppliers.filter((m) => m.risk === state.riskFilter)
      : mappedSuppliers;

    if (filtered.length === 0) {
      return `<div class="card empty">No suppliers match the selected tariff risk level.</div>`;
    }

    return `
      <div class="card" style="overflow:hidden;">
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Code</th><th>Supplier</th><th>Category</th><th>HS Code</th>
                <th>Origin</th><th>Est. Spend</th><th>Duty Rate</th><th>Est. Duty</th>
                <th>Risk</th><th>Basis</th><th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${filtered
                .map((m) => {
                  const s = m.supplier;
                  const t = m.schedule;
                  const basisLabel =
                    m.mappingBasis === "demo-seeded"
                      ? "demo"
                      : m.mappingBasis === "inferred-category"
                        ? "inferred"
                        : "unmapped";
                  return `
                    <tr class="row-hover">
                      <td class="mono">${escapeHtml(s.supplierCode)}</td>
                      <td>
                        <strong>${escapeHtml(s.legalName)}</strong>
                        ${s.status ? `<div><span class="muted" style="font-size:11px;">${escapeHtml(s.status)}</span></div>` : ""}
                      </td>
                      <td>${escapeHtml(s.category || "—")}</td>
                      <td class="mono">${escapeHtml(t ? t.hsCode : "—")}</td>
                      <td>${t ? `<span class="mono">${escapeHtml(t.origin)}</span>` : "—"}</td>
                      <td class="mono">${m.annualSpend > 0 ? escapeHtml(fmtMoneyShort(m.annualSpend)) : "—"}</td>
                      <td class="mono">${escapeHtml(fmtPct(m.rate))}</td>
                      <td class="mono" style="font-weight:700;">${m.estimatedDuty > 0 ? escapeHtml(fmtMoneyShort(m.estimatedDuty)) : "$0"}</td>
                      <td><span class="chip ${riskChipClass(m.risk)}">${escapeHtml(m.risk)}</span></td>
                      <td><span class="chip ${basisLabel === "inferred" ? "chip-amber" : "chip-slate"}">${escapeHtml(basisLabel)}</span></td>
                      <td>
                        ${t ? `<button type="button" class="btn-ghost btn-sm" data-action="estimate-supplier" data-schedule="${escapeHtml(t.id)}" data-value="${escapeHtml(String(m.annualSpend || 50000))}">Load</button>` : ""}
                      </td>
                    </tr>
                  `;
                })
                .join("")}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function buildMappedSuppliers() {
    const { rows } = SAINT.store.listSuppliers({ limit: 100 });
    return rows.map((supplier) => {
      const { schedule, annualSpend, mappingBasis } = resolveSupplierTariff(supplier);
      const rate = schedule ? effectiveRate(schedule) : 0;
      const risk = riskLevelForRate(rate);
      const estimatedDuty = annualSpend * (rate / 100);
      return { supplier, schedule, annualSpend, mappingBasis, rate, risk, estimatedDuty };
    });
  }

  function renderResultsOnly(mount) {
    const scheduleMount = mount.querySelector("#tariff-schedule-mount");
    const estResultsMount = mount.querySelector("#tariff-estimator-results");
    const exposureMount = mount.querySelector("#tariff-exposure-mount");
    const kpiMount = mount.querySelector("#tariff-kpi-mount");
    const estSelect = mount.querySelector("#tariff-est-select");

    const mapped = buildMappedSuppliers();
    if (kpiMount) kpiMount.innerHTML = renderKpis(mapped);
    if (scheduleMount) scheduleMount.innerHTML = renderScheduleTable(filteredSchedule());
    if (estResultsMount) estResultsMount.innerHTML = renderEstimatorBody(computeEstimator());
    if (exposureMount) exposureMount.innerHTML = renderSupplierExposureTable(mapped);
    if (estSelect && estSelect.value !== state.estScheduleId) estSelect.value = state.estScheduleId;
  }

  function renderShell(mount) {
    const mapped = buildMappedSuppliers();
    mount.innerHTML = `
      <div class="flex-between">
        <div>
          <h1 class="page-title">Tariffs &amp; Landed Cost</h1>
          <p class="page-sub">
            Look up HS duty rates, estimate shipment landed cost, and review supplier tariff exposure.
          </p>
        </div>
        <span class="chip chip-amber">DEMO DATA · SIMULATED</span>
      </div>

      <div class="note-warn mt-4">
        <strong>Simulated rates — no live trade API connected.</strong>
        This static build enforces <code>connect-src 'none'</code>, so all MFN, Section 301/232, and
        reciprocal duty rates below are illustrative local fixtures. In production, wire this module to
        the <strong>USITC HTS REST API</strong>, <strong>U.S. Census International Trade Data</strong>,
        or <strong>World Bank WITS</strong> behind a server proxy.
      </div>

      <div id="tariff-kpi-mount">${renderKpis(mapped)}</div>

      <div class="card card-pad mt-4" id="tariff-estimator-card">
        <h2 class="section-title" style="margin-top:0;">Landed Cost Estimator</h2>
        <div class="grid grid-4 mt-2">
          <div class="col-span-2">
            <label class="label" for="tariff-est-select">HS Code &amp; Country of Origin</label>
            <select class="input" id="tariff-est-select">${renderEstimatorOptions()}</select>
          </div>
          <div>
            <label class="label" for="tariff-est-value">Shipment Value (USD)</label>
            <input type="number" class="input" id="tariff-est-value" min="0" step="100" value="${escapeHtml(String(state.estValue))}" />
          </div>
          <div class="grid grid-2" style="gap:8px;">
            <div>
              <label class="label" for="tariff-est-freight">Freight/Ins. ($)</label>
              <input type="number" class="input" id="tariff-est-freight" min="0" step="50" value="${escapeHtml(String(state.estFreight))}" />
            </div>
            <div>
              <label class="label" for="tariff-est-qty">Units</label>
              <input type="number" class="input" id="tariff-est-qty" min="1" step="1" value="${escapeHtml(String(state.estQty))}" />
            </div>
          </div>
        </div>
        <div id="tariff-estimator-results">${renderEstimatorBody(computeEstimator())}</div>
      </div>

      <div class="flex-between mt-4">
        <h2 class="page-title">Tariff Rate Lookup</h2>
        <div class="filters">
          <input type="search" class="input" id="tariff-search" placeholder="Search HS code, product, country…" maxlength="120" value="${escapeHtml(state.query)}" />
          <select class="input" id="tariff-origin-filter">
            <option value="">All origins (ISO)</option>
            ${renderOriginOptions()}
          </select>
        </div>
      </div>
      <div class="mt-2" id="tariff-schedule-mount">${renderScheduleTable(filteredSchedule())}</div>

      <div class="flex-between mt-4">
        <h2 class="page-title">Supplier Tariff Exposure</h2>
        <div class="filters">
          <select class="input" id="tariff-risk-filter">
            <option value="">All risk levels</option>
            <option value="CRITICAL" ${state.riskFilter === "CRITICAL" ? "selected" : ""}>Critical (30%+)</option>
            <option value="HIGH" ${state.riskFilter === "HIGH" ? "selected" : ""}>High (15–29.9%)</option>
            <option value="MODERATE" ${state.riskFilter === "MODERATE" ? "selected" : ""}>Moderate (&gt;0–14.9%)</option>
            <option value="LOW" ${state.riskFilter === "LOW" ? "selected" : ""}>Low (0%)</option>
          </select>
        </div>
      </div>
      <div class="mt-2" id="tariff-exposure-mount">${renderSupplierExposureTable(mapped)}</div>

      <div class="note mt-4">
        <strong>Why ontology matters for tariffs:</strong>
        Tariff rates join strictly on canonical <code>HS-6 / HS-8 / HS-10</code> codes and
        <code>ISO 3166-1 alpha-2</code> country codes (for example, <code>8481.80.90</code> +
        <code>CN</code>). Free-text names like <code>"China"</code> vs. <code>"PRC"</code> or
        <code>"valves"</code> vs. <code>"flow-control"</code> break lookups and hide exposure.
      </div>
    `;
  }

  function bindEvents(mount) {
    const onSearch = debounce((val) => {
      state.query = val;
      const scheduleMount = mount.querySelector("#tariff-schedule-mount");
      if (scheduleMount) scheduleMount.innerHTML = renderScheduleTable(filteredSchedule());
    }, 150);

    mount.addEventListener("input", (e) => {
      const target = e.target;
      if (target.id === "tariff-search") {
        onSearch(target.value);
      } else if (target.id === "tariff-est-value") {
        state.estValue = target.value;
        const el = mount.querySelector("#tariff-estimator-results");
        if (el) el.innerHTML = renderEstimatorBody(computeEstimator());
      } else if (target.id === "tariff-est-freight") {
        state.estFreight = target.value;
        const el = mount.querySelector("#tariff-estimator-results");
        if (el) el.innerHTML = renderEstimatorBody(computeEstimator());
      } else if (target.id === "tariff-est-qty") {
        state.estQty = target.value;
        const el = mount.querySelector("#tariff-estimator-results");
        if (el) el.innerHTML = renderEstimatorBody(computeEstimator());
      }
    });

    mount.addEventListener("change", (e) => {
      const target = e.target;
      if (target.id === "tariff-origin-filter") {
        state.origin = target.value;
        renderResultsOnly(mount);
      } else if (target.id === "tariff-risk-filter") {
        state.riskFilter = target.value;
        renderResultsOnly(mount);
      } else if (target.id === "tariff-est-select") {
        state.estScheduleId = target.value;
        renderResultsOnly(mount);
      }
    });

    mount.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === "use-schedule") {
        state.estScheduleId = btn.dataset.id;
        renderResultsOnly(mount);
        const card = mount.querySelector("#tariff-estimator-card");
        if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (action === "estimate-supplier") {
        state.estScheduleId = btn.dataset.schedule;
        state.estValue = Number(btn.dataset.value) || 50000;
        const valInput = mount.querySelector("#tariff-est-value");
        if (valInput) valInput.value = String(state.estValue);
        renderResultsOnly(mount);
        const card = mount.querySelector("#tariff-estimator-card");
        if (card) card.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  }

  function init() {
    const mount = document.getElementById("tariffs-mount");
    if (!mount) return;
    renderShell(mount);
    bindEvents(mount);
    SAINT.store.subscribe(() => renderResultsOnly(mount));
  }

  SAINT.components.tariffs = { init };
})(window);
