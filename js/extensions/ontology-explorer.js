/**
 * SAINT Extension — Ontology Explorer, Alias Tester, Industry Cross-Links,
 * Role-Gated Governance & Suppliers Coverage Bar.
 *
 * CSP-SAFE EXTERNAL SCRIPT
 * Loads right after js/extensions/industry-and-workflow.js inside the
 * append-only modifications block of index.html. Requires NO edits to
 * js/ontology.js, js/store.js, js/components/*, or js/app.js.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  const { escapeHtml } = SAINT.utils || {
    escapeHtml: (v) =>
      String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
  };

  const CUSTOM_STORAGE_KEY = "saint.ontologyCustom.v1";

  const BUILTIN_ALIASES = [
    { alias: "usa", vocab: "countryIso", code: "US", label: "United States" },
    { alias: "u.s.", vocab: "countryIso", code: "US", label: "United States" },
    { alias: "u.s.a.", vocab: "countryIso", code: "US", label: "United States" },
    { alias: "america", vocab: "countryIso", code: "US", label: "United States" },
    { alias: "united states of america", vocab: "countryIso", code: "US", label: "United States" },
    { alias: "prc", vocab: "countryIso", code: "CN", label: "China" },
    { alias: "mainland china", vocab: "countryIso", code: "CN", label: "China" },
    { alias: "peoples republic of china", vocab: "countryIso", code: "CN", label: "China" },
    { alias: "uk", vocab: "countryIso", code: "GB", label: "United Kingdom" },
    { alias: "britain", vocab: "countryIso", code: "GB", label: "United Kingdom" },
    { alias: "great britain", vocab: "countryIso", code: "GB", label: "United Kingdom" },
    { alias: "korea", vocab: "countryIso", code: "KR", label: "South Korea" },
    { alias: "republic of korea", vocab: "countryIso", code: "KR", label: "South Korea" },
    { alias: "net 30", vocab: "paymentTerms", code: "NET30", label: "Net 30" },
    { alias: "net 45", vocab: "paymentTerms", code: "NET45", label: "Net 45" },
    { alias: "net 60", vocab: "paymentTerms", code: "NET60", label: "Net 60" },
    { alias: "net 15", vocab: "paymentTerms", code: "NET15", label: "Net 15" },
    { alias: "net 90", vocab: "paymentTerms", code: "NET90", label: "Net 90" },
    { alias: "immediate", vocab: "paymentTerms", code: "DUE_ON_RECEIPT", label: "Due on receipt" },
    { alias: "corp", vocab: "taxClassification", code: "C_CORPORATION", label: "C Corporation" },
    { alias: "c corp", vocab: "taxClassification", code: "C_CORPORATION", label: "C Corporation" },
    { alias: "c-corp", vocab: "taxClassification", code: "C_CORPORATION", label: "C Corporation" },
    { alias: "s corp", vocab: "taxClassification", code: "S_CORPORATION", label: "S Corporation" },
    { alias: "s-corp", vocab: "taxClassification", code: "S_CORPORATION", label: "S Corporation" },
    { alias: "sole prop", vocab: "taxClassification", code: "INDIVIDUAL_SOLE_PROPRIETOR", label: "Individual / Sole proprietor" },
    { alias: "admin", vocab: "userRole", code: "ADMIN", label: "Administrator" },
    { alias: "administrator", vocab: "userRole", code: "ADMIN", label: "Administrator" },
    { alias: "it software", vocab: "category (UNSPSC)", code: "43230000", label: "Software" },
    { alias: "software", vocab: "category (UNSPSC)", code: "43230000", label: "Software" },
    { alias: "saas", vocab: "category (UNSPSC)", code: "43230000", label: "Software" },
    { alias: "it", vocab: "industryType", code: "Information Technology", label: "Information Technology" },
    { alias: "tech", vocab: "industryType", code: "Information Technology", label: "Information Technology" },
    { alias: "logistics", vocab: "industryType", code: "Supply chain", label: "Supply chain" },
    { alias: "shipping", vocab: "industryType", code: "Supply chain", label: "Supply chain" },
    { alias: "port", vocab: "industryType", code: "Port Based Industry", label: "Port Based Industry" },
    { alias: "maritime", vocab: "industryType", code: "Port Based Industry", label: "Port Based Industry" },
  ];

  const INDUSTRY_CROSS_LINKS = [
    { industry: "Information Technology", unspsc: "43000000, 43230000, 81110000", hsCodes: "8471.50.01, 8504.40.95 (hardware)" },
    { industry: "Manufacturing", unspsc: "23000000, 31000000, 12000000", hsCodes: "8481.80.90, 7318.15.80, 8483.10.50" },
    { industry: "Retail", unspsc: "14000000, 24120000, 44120000", hsCodes: "4819.10.00, 3923.10.90" },
    { industry: "Industrial Engineering", unspsc: "23240000, 23290000, 72100000", hsCodes: "8482.10.50, 8483.10.50" },
    { industry: "Supply chain", unspsc: "78000000, 78100000, 78140000", hsCodes: "3923.10.90, 4819.10.00 (packaging)" },
    { industry: "Port Based Industry", unspsc: "78100000, 78130000, 24100000", hsCodes: "7318.15.80, 8481.80.90 (drayage/MRO)" },
    { industry: "Others", unspsc: "80100000, 80110000 (advisory/staffing)", hsCodes: "SERVICE/DOM (if non-physical)" },
  ];

  function loadCustom() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(CUSTOM_STORAGE_KEY);
      if (!raw) return { approvedAliases: [], pendingProposals: [] };
      const parsed = JSON.parse(raw);
      return {
        approvedAliases: Array.isArray(parsed.approvedAliases) ? parsed.approvedAliases : [],
        pendingProposals: Array.isArray(parsed.pendingProposals) ? parsed.pendingProposals : [],
      };
    } catch {
      return { approvedAliases: [], pendingProposals: [] };
    }
  }

  function saveCustom(data) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(CUSTOM_STORAGE_KEY, JSON.stringify(data));
      }
    } catch (err) {
      console.warn("SAINT ontology explorer: failed to persist custom rules", err);
    }
  }

  let customState = loadCustom();

  const uiState = {
    selectedVocab: "countryIso",
    vocabQuery: "",
    testerQuery: "USA",
    govNotice: "",
  };

  function getAllVocabs() {
    const out = [];
    const ontVocab = (SAINT.ontology && SAINT.ontology.VOCAB) || {};
    Object.entries(ontVocab).forEach(([key, v]) => {
      if (v && Array.isArray(v.entries)) {
        out.push({
          id: key,
          label: v.label || key,
          entries: v.entries.map((e) => ({
            code: e.code,
            label: e.label,
            chip: e.chip || "chip-slate",
          })),
        });
      }
    });

    const indExt = SAINT.extensions && SAINT.extensions.industryAndWorkflow;
    if (indExt && Array.isArray(indExt.INDUSTRY_OPTIONS)) {
      out.push({
        id: "industryType",
        label: "Industry type",
        entries: indExt.INDUSTRY_OPTIONS.map((name) => ({
          code: name,
          label: name,
          chip: "chip-saint",
        })),
      });
    }

    return out;
  }

  function currentUser() {
    if (SAINT.users && typeof SAINT.users.getCurrentUser === "function") {
      return SAINT.users.getCurrentUser();
    }
    return null;
  }

  function resolveAlias(rawText) {
    const q = String(rawText || "").trim();
    const ql = q.toLowerCase();
    if (!q) return null;

    const vocabs = getAllVocabs();

    for (const v of vocabs) {
      for (const e of v.entries) {
        if (String(e.code).toLowerCase() === ql) {
          return { vocab: v.id, code: e.code, label: e.label, chip: e.chip, provenance: "verified", basis: "Exact canonical code match" };
        }
      }
    }

    for (const v of vocabs) {
      for (const e of v.entries) {
        if (String(e.label).toLowerCase() === ql) {
          return { vocab: v.id, code: e.code, label: e.label, chip: e.chip, provenance: "verified", basis: "Exact canonical label match" };
        }
      }
    }

    const customHit = customState.approvedAliases.find((a) => String(a.alias).toLowerCase() === ql);
    if (customHit) {
      return {
        vocab: customHit.vocab,
        code: customHit.code,
        label: customHit.label || customHit.code,
        chip: "chip-saint",
        provenance: "inferred",
        basis: `Custom approved alias (added by ${customHit.approvedBy || customHit.proposedBy || "admin"})`,
      };
    }

    const builtin = BUILTIN_ALIASES.find((a) => a.alias === ql);
    if (builtin) {
      return {
        vocab: builtin.vocab,
        code: builtin.code,
        label: builtin.label,
        chip: "chip-amber",
        provenance: "inferred",
        basis: `Built-in synonym match ("${builtin.alias}")`,
      };
    }

    if (SAINT.ontology && SAINT.ontology.category && typeof SAINT.ontology.category.suggest === "function") {
      const sug = SAINT.ontology.category.suggest(q);
      if (sug) {
        return {
          vocab: "category (UNSPSC)",
          code: sug.code,
          label: sug.title,
          chip: "chip-amber",
          provenance: "inferred",
          basis: `Keyword suggestion (${Math.round(sug.confidence * 100)}% heuristic: ${(sug.basis || []).join(", ")})`,
        };
      }
    }

    for (const v of vocabs) {
      const hit = v.entries.find((e) => String(e.label).toLowerCase().includes(ql));
      if (hit && ql.length >= 3) {
        return {
          vocab: v.id,
          code: hit.code,
          label: hit.label,
          chip: hit.chip,
          provenance: "inferred",
          basis: `Partial label match in ${v.label}`,
        };
      }
    }

    return { vocab: "—", code: "—", label: "No canonical match", chip: "chip-slate", provenance: "unmapped", basis: "No exact code, label, alias, or keyword rule matched." };
  }

  function mountTabAndPanel() {
    const tabsNav = document.getElementById("tabs");
    const main = document.querySelector("main");
    if (!tabsNav || !main) return;

    if (!document.getElementById("tab-btn-ontology")) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "tab-btn";
      btn.setAttribute("role", "tab");
      btn.dataset.tab = "ontology";
      btn.id = "tab-btn-ontology";
      btn.setAttribute("aria-controls", "panel-ontology");
      btn.setAttribute("aria-selected", "false");
      btn.textContent = "Ontology";

      const usersBtn = document.getElementById("tab-btn-users");
      if (usersBtn && usersBtn.parentNode === tabsNav) {
        tabsNav.insertBefore(btn, usersBtn);
      } else {
        tabsNav.appendChild(btn);
      }
    }

    if (!document.getElementById("panel-ontology")) {
      const section = document.createElement("section");
      section.className = "panel";
      section.id = "panel-ontology";
      section.setAttribute("role", "tabpanel");
      section.setAttribute("aria-labelledby", "tab-btn-ontology");
      section.hidden = true;
      section.innerHTML = `<div id="ontology-mount"></div>`;
      main.appendChild(section);
    }

    if (!tabsNav.__ontologyWired) {
      tabsNav.__ontologyWired = true;
      tabsNav.addEventListener("click", (e) => {
        const clicked = e.target.closest(".tab-btn");
        if (!clicked) return;
        const ontBtn = document.getElementById("tab-btn-ontology");
        const ontPanel = document.getElementById("panel-ontology");
        if (!ontBtn || !ontPanel) return;

        if (clicked.dataset.tab === "ontology") {
          tabsNav.querySelectorAll(".tab-btn").forEach((b) => {
            b.setAttribute("aria-selected", String(b === ontBtn));
          });
          document.querySelectorAll("main > section.panel").forEach((p) => {
            p.hidden = p !== ontPanel;
          });
        } else {
          ontBtn.setAttribute("aria-selected", "false");
          ontPanel.hidden = true;
        }
      });
    }

    const strip = document.getElementById("saint-workflow-strip");
    if (strip) {
      strip.querySelectorAll(".workflow-step").forEach((stepBtn) => {
        const titleEl = stepBtn.querySelector(".workflow-step-title");
        if (titleEl && /ontology/i.test(titleEl.textContent || "")) {
          stepBtn.dataset.jumpTab = "ontology";
        }
      });
    }
  }

  function renderVocabBrowser(vocabs) {
    if (!vocabs.some((v) => v.id === uiState.selectedVocab) && vocabs.length) {
      uiState.selectedVocab = vocabs[0].id;
    }
    const active = vocabs.find((v) => v.id === uiState.selectedVocab) || { id: "", label: "", entries: [] };
    const q = uiState.vocabQuery.trim().toLowerCase();

    const pills = vocabs
      .map(
        (v) => `
          <button type="button" class="ont-pill ${v.id === active.id ? "active" : ""}" data-action="select-vocab" data-vocab="${escapeHtml(v.id)}">
            <span>${escapeHtml(v.label)}</span>
            <span class="ont-pill-count">${v.entries.length}</span>
          </button>
        `
      )
      .join("");

    const filtered = active.entries.filter((e) => {
      if (!q) return true;
      return String(e.code).toLowerCase().includes(q) || String(e.label).toLowerCase().includes(q);
    });

    const rowsHtml = filtered.length
      ? filtered
          .map((e) => {
            const customForCode = customState.approvedAliases
              .filter((a) => a.vocab === active.id && a.code === e.code)
              .map((a) => a.alias);
            return `
              <tr class="row-hover">
                <td class="mono">${escapeHtml(e.code)}</td>
                <td>${escapeHtml(e.label)}</td>
                <td><span class="chip ${escapeHtml(e.chip)}">${escapeHtml(e.label)}</span></td>
                <td>${customForCode.length ? customForCode.map((a) => `<span class="chip chip-slate" style="margin-right:4px;">${escapeHtml(a)}</span>`).join("") : `<span class="muted" style="font-size:11px;">—</span>`}</td>
              </tr>
            `;
          })
          .join("")
      : `<tr><td colspan="4" class="empty">No entries match "${escapeHtml(uiState.vocabQuery)}".</td></tr>`;

    return `
      <div class="card card-pad mt-4">
        <div class="flex-between">
          <div>
            <h2 class="section-title" style="margin:0;">Live Vocabulary Browser</h2>
            <p class="muted" style="font-size:12px; margin:2px 0 0;">Inspecting ${vocabs.length} controlled vocabularies directly from <code>SAINT.ontology.VOCAB</code> and extensions.</p>
          </div>
          <input type="search" class="input" id="ont-vocab-search" placeholder="Filter code or label…" value="${escapeHtml(uiState.vocabQuery)}" style="max-width:240px;" />
        </div>
        <div class="ont-pills mt-4">${pills}</div>
        <div class="table-wrap mt-4">
          <table>
            <thead>
              <tr><th>Canonical Code</th><th>Label</th><th>Chip Preview</th><th>Custom Aliases</th></tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderAliasResult(res) {
    if (!res) {
      return `<div class="muted mt-2" style="font-size:12px;">Type any free-text term above to test resolution.</div>`;
    }
    const provClass =
      res.provenance === "verified" ? "chip-emerald" : res.provenance === "inferred" ? "chip-amber" : "chip-slate";
    return `
      <div class="ont-alias-result mt-4">
        <div class="flex-between">
          <div>
            <span class="chip ${provClass}">${escapeHtml(res.provenance)}</span>
            <strong style="margin-left:8px;">${escapeHtml(res.label)}</strong>
            <span class="mono muted" style="margin-left:6px; font-size:12px;">${escapeHtml(res.vocab)} : ${escapeHtml(res.code)}</span>
          </div>
          <span class="chip ${escapeHtml(res.chip)}">${escapeHtml(res.code)}</span>
        </div>
        <p class="muted" style="font-size:12px; margin:6px 0 0;">${escapeHtml(res.basis)}</p>
      </div>
    `;
  }

  function renderAliasTester() {
    const samples = ["USA", "America", "U.S.", "PRC", "IT Software", "software", "net 30", "corp", "admin"];
    return `
      <div class="card card-pad mt-4">
        <h2 class="section-title" style="margin-top:0;">Alias &amp; Synonym Tester</h2>
        <p class="muted" style="font-size:12px; margin:0 0 10px;">Test how messy supplier input resolves to canonical codes with provenance badges.</p>
        <input type="search" class="input" id="ont-alias-input" placeholder="Try: USA, PRC, IT Software, net 30, corp, admin…" value="${escapeHtml(uiState.testerQuery)}" />
        <div class="ont-pills mt-2">
          ${samples
            .map(
              (s) =>
                `<button type="button" class="ont-sample-btn" data-action="try-alias" data-sample="${escapeHtml(s)}">${escapeHtml(s)}</button>`
            )
            .join("")}
        </div>
        <div id="ont-alias-result-mount">${renderAliasResult(resolveAlias(uiState.testerQuery))}</div>
      </div>
    `;
  }

  function renderCrossLinks() {
    const indExt = SAINT.extensions && SAINT.extensions.industryAndWorkflow;
    const schemas = (indExt && indExt.INDUSTRY_SCHEMAS) || {};

    return `
      <div class="card card-pad mt-4">
        <h2 class="section-title" style="margin-top:0;">Industry → Code Cross-Link Hierarchy</h2>
        <p class="muted" style="font-size:12px; margin:0 0 12px;">How the 7 canonical Industry Types connect to UNSPSC segments, representative HS codes, and required onboarding intake fields.</p>
        <div class="ont-cross-grid">
          ${INDUSTRY_CROSS_LINKS.map((row) => {
            const fields = (schemas[row.industry] || []).map((f) => f.label.replace(/\s*\*$/, ""));
            return `
              <div class="ont-cross-card">
                <h4>${escapeHtml(row.industry)}</h4>
                <div class="ont-cross-meta"><strong>UNSPSC:</strong> <code>${escapeHtml(row.unspsc)}</code></div>
                <div class="ont-cross-meta"><strong>HS Codes:</strong> <code>${escapeHtml(row.hsCodes)}</code></div>
                <div class="ont-cross-meta"><strong>Intake:</strong> ${escapeHtml(fields.length ? fields.join(", ") : "Standard W-9 & master record")}</div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  function renderGovernance(vocabs) {
    const user = currentUser();
    const role = (user && user.role) || "VIEWER";
    const isAdmin = role === "ADMIN";
    const isApprover = role === "APPROVER";
    const canEdit = isAdmin || isApprover;

    const vocabOptions = vocabs
      .map((v) => `<option value="${escapeHtml(v.id)}">${escapeHtml(v.label)} (${escapeHtml(v.id)})</option>`)
      .join("");

    const pendingRows = customState.pendingProposals.length
      ? customState.pendingProposals
          .map(
            (p) => `
              <tr>
                <td class="mono">${escapeHtml(p.alias)}</td>
                <td><span class="mono">${escapeHtml(p.vocab)}:${escapeHtml(p.code)}</span></td>
                <td>${escapeHtml(p.proposedBy || "—")}</td>
                <td><span class="chip chip-amber">PENDING</span></td>
                <td>
                  ${canEdit ? `<button type="button" class="btn-ghost btn-sm" data-action="approve-proposal" data-id="${escapeHtml(p.id)}">Approve</button>
                  <button type="button" class="btn-ghost btn-sm" data-action="reject-proposal" data-id="${escapeHtml(p.id)}">Reject</button>` : `<span class="muted" style="font-size:11px;">Read-only</span>`}
                </td>
              </tr>
            `
          )
          .join("")
      : `<tr><td colspan="5" class="muted" style="font-size:12px;">No pending proposals.</td></tr>`;

    return `
      <div class="card card-pad mt-4">
        <div class="flex-between">
          <div>
            <h2 class="section-title" style="margin:0;">Role-Gated Ontology Governance</h2>
            <p class="muted" style="font-size:12px; margin:2px 0 0;">Stored locally in <code>localStorage["${CUSTOM_STORAGE_KEY}"]</code>. Current role: <strong>${escapeHtml(role)}</strong>${user ? ` (${escapeHtml(user.name)})` : ""}.</p>
          </div>
          <span class="chip ${isAdmin ? "chip-violet" : isApprover ? "chip-orange" : "chip-slate"}">${escapeHtml(role)}</span>
        </div>

        ${uiState.govNotice ? `<div class="flash flash-ok mt-2">${escapeHtml(uiState.govNotice)}</div>` : ""}

        ${
          canEdit
            ? `
          <form id="ont-gov-form" class="grid grid-4 mt-4" style="align-items:end;">
            <div>
              <label class="label" for="ont-gov-alias">Alias / Synonym *</label>
              <input class="input" id="ont-gov-alias" placeholder="e.g. Bharat" required maxlength="80" />
            </div>
            <div>
              <label class="label" for="ont-gov-vocab">Vocabulary *</label>
              <select class="input" id="ont-gov-vocab">${vocabOptions}</select>
            </div>
            <div>
              <label class="label" for="ont-gov-code">Canonical Code *</label>
              <input class="input" id="ont-gov-code" placeholder="e.g. IN" required maxlength="80" />
            </div>
            <div>
              <button type="submit" class="btn-primary">${isAdmin ? "Add & Approve Alias" : "Propose Alias"}</button>
            </div>
          </form>
        `
            : `
          <div class="note mt-4">
            <strong>Read-only view:</strong> Switch to <strong>Administrator (ADMIN)</strong> or <strong>Approver (APPROVER)</strong> on the <strong>Users</strong> tab to add, propose, or approve custom ontology aliases.
          </div>
        `
        }

        <div class="table-wrap mt-4">
          <table>
            <thead>
              <tr><th>Alias</th><th>Maps To</th><th>Proposed By</th><th>Status</th><th>Action</th></tr>
            </thead>
            <tbody>${pendingRows}</tbody>
          </table>
        </div>
      </div>
    `;
  }

  function renderOntologyPanel() {
    const mount = document.getElementById("ontology-mount");
    if (!mount) return;
    const vocabs = getAllVocabs();

    mount.innerHTML = `
      <div class="flex-between">
        <div>
          <h1 class="page-title">Ontology Explorer &amp; Governance</h1>
          <p class="page-sub">Browse canonical vocabularies, test free-text aliases, inspect Industry → Code cross-links, and govern custom synonyms.</p>
        </div>
        <span class="chip chip-saint">${vocabs.length} Vocabularies</span>
      </div>
      ${renderAliasTester()}
      ${renderVocabBrowser(vocabs)}
      ${renderCrossLinks()}
      ${renderGovernance(vocabs)}
    `;
  }

  function renderCoverageBar() {
    const panel = document.getElementById("panel-suppliers");
    const tableMount = document.getElementById("suppliers-mount");
    if (!panel || !tableMount || !SAINT.store) return;

    let bar = document.getElementById("suppliers-ontology-coverage");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "suppliers-ontology-coverage";
      bar.className = "ont-coverage-bar mt-4";
      panel.insertBefore(bar, tableMount);
    }

    const { rows } = SAINT.store.listSuppliers({ limit: 500, industryType: "" });
    const total = rows.length;
    const withIndustry = rows.filter((r) => Boolean(r.industryType)).length;
    const withCategory = rows.filter((r) => Boolean(r.categoryCode)).length;
    const indPct = total ? Math.round((withIndustry / total) * 100) : 0;
    const catPct = total ? Math.round((withCategory / total) * 100) : 0;

    bar.innerHTML = `
      <div class="ont-coverage-item">
        <div class="flex-between">
          <span class="ont-coverage-label">Industry Type Coverage</span>
          <strong class="mono">${indPct}% (${withIndustry}/${total})</strong>
        </div>
        <div class="ont-progress-track"><div class="ont-progress-fill" style="width:${indPct}%;"></div></div>
      </div>
      <div class="ont-coverage-item">
        <div class="flex-between">
          <span class="ont-coverage-label">UNSPSC Category Code Coverage</span>
          <strong class="mono">${catPct}% (${withCategory}/${total})</strong>
        </div>
        <div class="ont-progress-track"><div class="ont-progress-fill ont-progress-emerald" style="width:${catPct}%;"></div></div>
      </div>
    `;
  }

  function wireOntologyEvents() {
    const mount = document.getElementById("ontology-mount");
    if (!mount || mount.__ontologyEventsWired) return;
    mount.__ontologyEventsWired = true;

    mount.addEventListener("input", (e) => {
      if (e.target.id === "ont-alias-input") {
        uiState.testerQuery = e.target.value;
        const resultEl = document.getElementById("ont-alias-result-mount");
        if (resultEl) resultEl.innerHTML = renderAliasResult(resolveAlias(uiState.testerQuery));
      } else if (e.target.id === "ont-vocab-search") {
        uiState.vocabQuery = e.target.value;
        renderOntologyPanel();
        const refocused = document.getElementById("ont-vocab-search");
        if (refocused && typeof refocused.focus === "function") refocused.focus();
      }
    });

    mount.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn || !mount.contains(btn)) return;
      const action = btn.dataset.action;

      if (action === "select-vocab") {
        uiState.selectedVocab = btn.dataset.vocab;
        renderOntologyPanel();
      } else if (action === "try-alias") {
        uiState.testerQuery = btn.dataset.sample || "";
        const input = document.getElementById("ont-alias-input");
        if (input) input.value = uiState.testerQuery;
        const resultEl = document.getElementById("ont-alias-result-mount");
        if (resultEl) resultEl.innerHTML = renderAliasResult(resolveAlias(uiState.testerQuery));
      } else if (action === "approve-proposal") {
        const user = currentUser();
        if (!user || (user.role !== "ADMIN" && user.role !== "APPROVER")) return;
        const id = btn.dataset.id;
        const idx = customState.pendingProposals.findIndex((p) => p.id === id);
        if (idx === -1) return;
        const [prop] = customState.pendingProposals.splice(idx, 1);
        customState.approvedAliases.push({
          alias: prop.alias,
          vocab: prop.vocab,
          code: prop.code,
          label: prop.label || prop.code,
          proposedBy: prop.proposedBy,
          approvedBy: user.name,
        });
        saveCustom(customState);
        uiState.govNotice = `Approved alias "${prop.alias}" → ${prop.vocab}:${prop.code}.`;
        renderOntologyPanel();
      } else if (action === "reject-proposal") {
        const user = currentUser();
        if (!user || (user.role !== "ADMIN" && user.role !== "APPROVER")) return;
        const id = btn.dataset.id;
        const idx = customState.pendingProposals.findIndex((p) => p.id === id);
        if (idx === -1) return;
        const [removed] = customState.pendingProposals.splice(idx, 1);
        saveCustom(customState);
        uiState.govNotice = `Rejected proposal "${removed.alias}".`;
        renderOntologyPanel();
      }
    });

    mount.addEventListener("submit", (e) => {
      if (e.target.id !== "ont-gov-form") return;
      e.preventDefault();
      const user = currentUser();
      if (!user || (user.role !== "ADMIN" && user.role !== "APPROVER")) return;

      const alias = String((document.getElementById("ont-gov-alias") || {}).value || "").trim();
      const vocab = String((document.getElementById("ont-gov-vocab") || {}).value || "").trim();
      const code = String((document.getElementById("ont-gov-code") || {}).value || "").trim();
      if (!alias || !vocab || !code) return;

      const matchVocab = getAllVocabs().find((v) => v.id === vocab);
      const matchEntry = matchVocab && matchVocab.entries.find((en) => String(en.code).toLowerCase() === code.toLowerCase());
      const canonicalCode = matchEntry ? matchEntry.code : code;
      const label = matchEntry ? matchEntry.label : code;

      if (user.role === "ADMIN") {
        customState.approvedAliases.push({ alias, vocab, code: canonicalCode, label, approvedBy: user.name });
        uiState.govNotice = `Added & approved alias "${alias}" → ${vocab}:${canonicalCode}.`;
      } else {
        customState.pendingProposals.push({
          id: "prop-" + Date.now(),
          alias,
          vocab,
          code: canonicalCode,
          label,
          proposedBy: user.name,
        });
        uiState.govNotice = `Proposed alias "${alias}" → ${vocab}:${canonicalCode} for approval.`;
      }

      saveCustom(customState);
      renderOntologyPanel();
    });
  }

  function init() {
    mountTabAndPanel();
    renderOntologyPanel();
    wireOntologyEvents();
    renderCoverageBar();

    if (SAINT.users && typeof SAINT.users.subscribe === "function") {
      SAINT.users.subscribe(() => renderOntologyPanel());
    }
    if (SAINT.store && typeof SAINT.store.subscribe === "function") {
      SAINT.store.subscribe(() => renderCoverageBar());
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

  SAINT.extensions = SAINT.extensions || {};
  SAINT.extensions.ontologyExplorer = { init, resolveAlias, getAllVocabs };
})(window);
