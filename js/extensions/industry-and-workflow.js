/**
 * SAINT Extension — Header Visual Workflow + Industry Type Field, Filter & Dynamic Intake.
 * Loaded from the append-only block at the end of <body> (CSP script-src 'self').
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  const { escapeHtml } = SAINT.utils || {
    escapeHtml: (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  };

  const INDUSTRY_STORAGE_KEY = "saint.supplierIndustry.v1";

  const INDUSTRY_OPTIONS = Object.freeze([
    "Information Technology",
    "Manufacturing",
    "Retail",
    "Industrial Engineering",
    "Supply chain",
    "Port Based Industry",
    "Others",
  ]);

  const DEFAULT_SUPPLIER_INDUSTRIES = {
    "Acme Industrial Supply Inc": "Manufacturing",
    "Northwind Logistics LLC": "Supply chain",
    "Bluepeak Software Corp": "Information Technology",
    "Cedar Ridge Facilities Services": "Industrial Engineering",
    "Global Precision Components Ltd": "Manufacturing",
    "Harbor Point Consulting Partners": "Others",
    "Vertex Chemical Solutions Inc": "Manufacturing",
    "Silverline Packaging Co": "Supply chain",
    "Meridian Staffing Group LLC": "Others",
    "Orchard Data Centers Inc": "Information Technology",
  };

  const INDUSTRY_SCHEMAS = {
    "Information Technology": [
      { key: "securityCerts", label: "Security Certifications", type: "select", options: ["", "SOC 2 Type II", "ISO 27001", "FedRAMP", "SOC 2 + ISO 27001", "None / Pending"] },
      { key: "dataClassification", label: "Data Access Level", type: "select", options: ["", "Public / None", "Internal", "Confidential", "PII / Restricted"] },
      { key: "cloudRegion", label: "Primary Hosting / Cloud Region", type: "text", placeholder: "e.g. AWS us-east-1, Azure West US" },
      { key: "slaUptime", label: "SLA Uptime Commitment", type: "text", placeholder: "e.g. 99.95%" },
    ],
    Manufacturing: [
      { key: "isoQuality", label: "Quality Certification", type: "select", options: ["", "ISO 9001", "IATF 16949", "AS9100", "ISO 13485", "None / Pending"] },
      { key: "plantLocations", label: "Primary Plant Location(s)", type: "text", placeholder: "e.g. Detroit, MI; Monterrey, MX" },
      { key: "leadTimeDays", label: "Typical Lead Time (days)", type: "number", placeholder: "e.g. 45" },
      { key: "moqNotes", label: "MOQ / Capacity Notes", type: "text", placeholder: "e.g. 5,000 units/month max" },
    ],
    Retail: [
      { key: "channelSupport", label: "Fulfillment Channels", type: "select", options: ["", "Brick & Mortar", "E-commerce", "Omnichannel", "Wholesale / B2B"] },
      { key: "ediCapable", label: "EDI / ASN Integration", type: "select", options: ["", "EDI 850/856 Ready", "Portal Only", "In Progress", "Not Supported"] },
      { key: "skuCount", label: "Active SKU Count (approx.)", type: "number", placeholder: "e.g. 250" },
      { key: "returnsPolicy", label: "Returns / Defect Allowance", type: "text", placeholder: "e.g. 30-day RMA, 2% allowance" },
    ],
    "Industrial Engineering": [
      { key: "engineeringLicense", label: "PE / Engineering Accreditation", type: "text", placeholder: "e.g. Licensed PE (TX, CA)" },
      { key: "cadStandards", label: "CAD / BIM Standards", type: "select", options: ["", "AutoCAD / DWG", "SolidWorks", "Revit / BIM", "STEP / Neutral", "Other"] },
      { key: "safetyRating", label: "Safety Rating (EMR / TRIR)", type: "text", placeholder: "e.g. EMR 0.82" },
      { key: "projectScope", label: "Core Discipline", type: "text", placeholder: "e.g. Mechanical, Controls, HVAC" },
    ],
    "Supply chain": [
      { key: "serviceModes", label: "Primary Modes / Services", type: "select", options: ["", "3PL / Warehousing", "FTL / LTL Ground", "Air / Ocean Freight", "Last-Mile", "Cold Chain"] },
      { key: "coverageRegions", label: "Geographic Coverage", type: "text", placeholder: "e.g. North America, APAC" },
      { key: "coldChain", label: "Temperature-Controlled Capability", type: "select", options: ["", "Yes — Validated Cold Chain", "Ambient Only", "Partial"] },
      { key: "trackingTech", label: "Visibility / TMS Platform", type: "text", placeholder: "e.g. SAP TM, project44, API" },
    ],
    "Port Based Industry": [
      { key: "portCodes", label: "UN/LOCODE / Primary Port(s)", type: "text", placeholder: "e.g. USLAX, USLGB, USSAV" },
      { key: "terminalType", label: "Terminal / Facility Type", type: "select", options: ["", "Container", "Bulk / Breakbulk", "Ro-Ro", "Drayage / Intermodal", "Bonded Warehouse"] },
      { key: "customsBroker", label: "Licensed Customs Broker / C-TPAT", type: "select", options: ["", "C-TPAT Certified", "Licensed Broker Only", "Both", "None / Pending"] },
      { key: "maritimeCompliance", label: "Maritime / ISPS Compliance", type: "text", placeholder: "e.g. ISPS Code, TWIC-cleared drivers" },
    ],
    Others: [
      { key: "customIndustry", label: "Specify Industry Type *", type: "text", placeholder: "Enter industry sector" },
      { key: "industryNotes", label: "Onboarding Notes & Requirements", type: "text", placeholder: "Key compliance, licensing, or scope details" },
    ],
  };

  function loadIndustryMap() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(INDUSTRY_STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveIndustryMap(map) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(INDUSTRY_STORAGE_KEY, JSON.stringify(map));
      }
    } catch (err) {
      console.warn("SAINT industry extension: persistence failed", err);
    }
  }

  let industryMap = loadIndustryMap();
  let currentIndustryFilter = "";

  function getIndustryRecord(supplier) {
    if (!supplier) return { industryType: "", industryDetails: {} };
    const stored = industryMap[supplier.id] || industryMap[supplier.supplierCode];
    if (stored && stored.industryType) return stored;
    const fallback = DEFAULT_SUPPLIER_INDUSTRIES[supplier.legalName] || "";
    return { industryType: fallback, industryDetails: {} };
  }

  function collectIndustryDetails(form) {
    const details = {};
    if (!form) return details;
    form.querySelectorAll("[data-industry-field]").forEach((el) => {
      const key = el.dataset.industryField;
      const val = String(el.value || "").trim();
      if (key && val) details[key] = val;
    });
    return details;
  }

  const WORKFLOW_STEPS = [
    { num: 1, title: "Onboarding", sub: "W-9 & industry intake", tab: "add" },
    { num: 2, title: "Ontology & Validation", sub: "UNSPSC, HS & ISO codes", tab: "about" },
    { num: 3, title: "Risk & Tariffs", sub: "Alerts & landed cost", tab: "tariffs" },
    { num: 4, title: "AI Genie", sub: "Automated market scans", tab: "genie" },
    { num: 5, title: "Governance", sub: "Roles & approval audit", tab: "users" },
  ];

  function mountWorkflowStrip() {
    if (document.getElementById("saint-workflow-strip")) return;
    const header = document.querySelector("header.app-header");
    if (!header || !header.parentNode) return;

    const strip = document.createElement("section");
    strip.id = "saint-workflow-strip";
    strip.className = "workflow-strip";
    strip.setAttribute("aria-label", "SAINT supplier management lifecycle");

    const parts = [];
    WORKFLOW_STEPS.forEach((step, idx) => {
      parts.push(`
        <button type="button" class="workflow-step" data-jump-tab="${escapeHtml(step.tab)}">
          <span class="workflow-step-num" aria-hidden="true">${step.num}</span>
          <span class="workflow-step-text">
            <span class="workflow-step-title">${escapeHtml(step.title)}</span>
            <span class="workflow-step-sub">${escapeHtml(step.sub)}</span>
          </span>
        </button>
      `);
      if (idx < WORKFLOW_STEPS.length - 1) {
        parts.push(`<span class="workflow-arrow" aria-hidden="true">→</span>`);
      }
    });

    strip.innerHTML = `<div class="wrap workflow-strip-inner">${parts.join("")}</div>`;
    header.parentNode.insertBefore(strip, header.nextSibling);

    strip.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-jump-tab]");
      if (!btn) return;
      const tabBtn = document.getElementById(`tab-btn-${btn.dataset.jumpTab}`);
      if (tabBtn && typeof tabBtn.click === "function") tabBtn.click();
    });
  }

  function renderIndustryFieldsHtml(industry) {
    const schema = INDUSTRY_SCHEMAS[industry];
    if (!schema || !schema.length) return "";

    const fieldsHtml = schema
      .map((f) => {
        const id = `f-ind-${f.key}`;
        if (f.type === "select") {
          const opts = f.options
            .map((opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt || "— Select —")}</option>`)
            .join("");
          return `
            <div>
              <label class="label" for="${id}">${escapeHtml(f.label)}</label>
              <select class="input" id="${id}" data-industry-field="${escapeHtml(f.key)}">${opts}</select>
            </div>
          `;
        }
        return `
          <div>
            <label class="label" for="${id}">${escapeHtml(f.label)}</label>
            <input class="input" type="${escapeHtml(f.type || "text")}" id="${id}" data-industry-field="${escapeHtml(f.key)}" placeholder="${escapeHtml(f.placeholder || "")}" maxlength="200" />
          </div>
        `;
      })
      .join("");

    return `
      <fieldset class="industry-intake-box">
        <legend>${escapeHtml(industry)} — Industry-Specific Intake</legend>
        <div class="grid grid-2">${fieldsHtml}</div>
      </fieldset>
    `;
  }

  function updateOnboardingForIndustry(industry) {
    const titleEl = document.querySelector("#panel-add .page-title");
    const container = document.getElementById("industry-dynamic-fields");
    if (titleEl) {
      titleEl.textContent = industry
        ? `Supplier Onboarding — ${industry}`
        : "Supplier Onboarding";
    }
    if (container) {
      container.innerHTML = industry ? renderIndustryFieldsHtml(industry) : "";
    }
  }

  function mountOnboardingIndustry() {
    const form = document.getElementById("supplier-form");
    if (!form || document.getElementById("f-industryType")) return;

    const firstGrid = form.querySelector(".grid.grid-2");
    if (!firstGrid) return;

    const fieldWrap = document.createElement("div");
    fieldWrap.className = "col-span-2";
    const opts = INDUSTRY_OPTIONS.map(
      (opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
    ).join("");
    fieldWrap.innerHTML = `
      <label class="label" for="f-industryType">Industry Type *</label>
      <select class="input" id="f-industryType" name="industryType" required>
        <option value="">— Select industry type —</option>
        ${opts}
      </select>
      <div class="field-error" data-error-for="industryType"></div>
    `;
    firstGrid.insertBefore(fieldWrap, firstGrid.firstChild);

    const dynamicWrap = document.createElement("div");
    dynamicWrap.id = "industry-dynamic-fields";
    if (firstGrid.nextSibling) {
      firstGrid.parentNode.insertBefore(dynamicWrap, firstGrid.nextSibling);
    } else {
      firstGrid.parentNode.appendChild(dynamicWrap);
    }

    const selectEl = document.getElementById("f-industryType");
    selectEl.addEventListener("change", () => {
      updateOnboardingForIndustry(selectEl.value);
    });

    form.addEventListener("reset", () => {
      setTimeout(() => updateOnboardingForIndustry(selectEl.value), 0);
    });
  }

  function mountSuppliersIndustryFilter() {
    if (document.getElementById("supplier-industry-filter")) return;
    const filtersBar = document.querySelector("#panel-suppliers .filters");
    if (!filtersBar) return;

    const select = document.createElement("select");
    select.className = "input";
    select.id = "supplier-industry-filter";
    select.setAttribute("aria-label", "Filter by industry type");
    select.innerHTML =
      `<option value="">All industries</option>` +
      INDUSTRY_OPTIONS.map(
        (opt) => `<option value="${escapeHtml(opt)}">${escapeHtml(opt)}</option>`
      ).join("");

    filtersBar.appendChild(select);

    select.addEventListener("change", () => {
      currentIndustryFilter = select.value;
      const typeFilter = document.getElementById("supplier-type-filter");
      if (typeFilter && typeof Event === "function") {
        typeFilter.dispatchEvent(new Event("change", { bubbles: true }));
      }
    });
  }

  function wrapStore() {
    const store = SAINT.store;
    if (!store || store.__industryWrapped) return;
    store.__industryWrapped = true;

    const origAdd = store.addSupplier;
    store.addSupplier = function (rawFields) {
      const form = document.getElementById("supplier-form");
      const industryEl = document.getElementById("f-industryType");
      const industryType =
        (rawFields && rawFields.industryType) ||
        (industryEl ? industryEl.value : "");
      const industryDetails =
        (rawFields && rawFields.industryDetails) ||
        collectIndustryDetails(form);

      if (!industryType || !INDUSTRY_OPTIONS.includes(industryType)) {
        return {
          ok: false,
          errors: { industryType: ["Select an industry type."] },
        };
      }

      if (industryType === "Others" && !industryDetails.customIndustry) {
        return {
          ok: false,
          errors: { industryType: ["Enter a custom industry name under 'Others'."] },
        };
      }

      const result = origAdd.call(store, rawFields);
      if (result && result.ok && result.supplier) {
        industryMap[result.supplier.id] = { industryType, industryDetails };
        saveIndustryMap(industryMap);
        result.supplier.industryType = industryType;
        result.supplier.industryDetails = industryDetails;
      }
      return result;
    };

    const origList = store.listSuppliers;
    store.listSuppliers = function (opts = {}) {
      const activeIndustry = opts.industryType !== undefined ? opts.industryType : currentIndustryFilter;
      const baseOpts = activeIndustry ? Object.assign({}, opts, { limit: undefined }) : opts;
      const res = origList.call(store, baseOpts);

      let enriched = res.rows.map((s) => {
        const meta = getIndustryRecord(s);
        return Object.assign({}, s, {
          industryType: meta.industryType,
          industryDetails: meta.industryDetails,
        });
      });

      if (activeIndustry) {
        enriched = enriched.filter((s) => s.industryType === activeIndustry);
      }

      const total = enriched.length;
      if (opts.limit && activeIndustry) {
        enriched = enriched.slice(0, opts.limit);
      }

      return { rows: enriched, total };
    };
  }

  function init() {
    mountWorkflowStrip();
    mountOnboardingIndustry();
    mountSuppliersIndustryFilter();
    wrapStore();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  SAINT.extensions = SAINT.extensions || {};
  SAINT.extensions.industryAndWorkflow = {
    init,
    INDUSTRY_OPTIONS,
    INDUSTRY_SCHEMAS,
    getIndustryRecord,
  };
})(window);
