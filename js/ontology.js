/**
 * SAINT.ontology — the single source of truth for every controlled vocabulary
 * in the application, plus the procurement category taxonomy.
 *
 * WHY THIS EXISTS
 * ---------------
 * Before this module the same vocabularies were declared independently in
 * several places (the Drizzle pgEnums and the Zod lists in the server build,
 * js/validation.js here, the risk-rule objects in the news classifier). Nothing
 * tied them together, so they drifted: this build grew a DAILY news cadence and
 * paymentTerms/currency lists that the server build's enums never had. Literal
 * string unions can't catch that — they match until the day they don't.
 *
 * Everything now derives from VOCAB. validation.js re-exports from here rather
 * than re-declaring, so adding a value is a one-line change in one file.
 *
 * ON THE CATEGORY TAXONOMY
 * ------------------------
 * `category` was free text (varchar 120), which makes spend analytics
 * impossible — "IT Software" and "Software - IT" are different categories
 * forever. This module replaces it with codes.
 *
 * The starter taxonomy below is NOT the complete UNSPSC dataset and must not be
 * treated as authoritative. Each node carries a `source`:
 *
 *   "onet"        verified verbatim against the O*NET 30.2 UNSPSC Reference
 *                 (U.S. DoL/ETA, CC BY 4.0). Codes and titles are exact.
 *   "provisional" plausible code and title that could NOT be verified against a
 *                 primary source. The O*NET extract only covers segments 10-24
 *                 (physical goods), so every service segment here is unverified.
 *
 * Before production, replace this with the licensed UNSPSC dataset from GS1 US
 * via loadTaxonomy() — see README. Until then the UI marks provisional codes so
 * nobody mistakes a guess for a commodity code.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});

  /* ------------------------------------------------------------------ */
  /* Controlled vocabularies                                             */
  /* ------------------------------------------------------------------ */

  /**
   * @param {string} id
   * @param {string} label   human name, used in form labels and error text
   * @param {Array<{code:string,label:string,chip?:string,rank?:number}>} entries
   */
  function defineVocab(id, label, entries) {
    const byCode = new Map(entries.map((e) => [e.code, e]));
    return {
      id,
      label,
      entries: Object.freeze(entries.map(Object.freeze)),
      /** Just the codes, in declaration order. */
      codes: Object.freeze(entries.map((e) => e.code)),
      has(code) {
        return byCode.has(code);
      },
      get(code) {
        return byCode.get(code) || null;
      },
      /** Display label for a code; falls back to the raw code so the UI never blanks. */
      labelOf(code) {
        const e = byCode.get(code);
        return e ? e.label : code || "";
      },
      /** CSS chip class for a code, if the vocabulary defines one. */
      chipOf(code) {
        const e = byCode.get(code);
        return (e && e.chip) || "chip-slate";
      },
      /** Numeric rank for ordering (severity, role seniority). 0 when undefined. */
      rankOf(code) {
        const e = byCode.get(code);
        return e && typeof e.rank === "number" ? e.rank : 0;
      },
      /** Coerce an untrusted value to a valid code, or the given default. */
      coerce(value, fallback) {
        return byCode.has(value) ? value : fallback;
      },
    };
  }

  const VOCAB = {
    companyType: defineVocab("companyType", "Company type", [
      { code: "PUBLIC", label: "Public", chip: "chip-violet" },
      { code: "PRIVATE", label: "Private", chip: "chip-slate" },
    ]),

    supplierStatus: defineVocab("supplierStatus", "Supplier status", [
      { code: "DRAFT", label: "Draft", chip: "chip-slate" },
      { code: "ACTIVE", label: "Active", chip: "chip-emerald" },
      { code: "ON_HOLD", label: "On hold", chip: "chip-amber" },
      { code: "BLOCKED", label: "Blocked", chip: "chip-red" },
    ]),

    taxClassification: defineVocab("taxClassification", "Tax classification", [
      { code: "INDIVIDUAL_SOLE_PROPRIETOR", label: "Individual / Sole proprietor" },
      { code: "C_CORPORATION", label: "C Corporation" },
      { code: "S_CORPORATION", label: "S Corporation" },
      { code: "PARTNERSHIP", label: "Partnership" },
      { code: "TRUST_ESTATE", label: "Trust / Estate" },
      { code: "LLC", label: "Limited Liability Company" },
      { code: "OTHER", label: "Other" },
      { code: "UNKNOWN", label: "Unknown" },
    ]),

    // NOTE: DAILY exists only in this static build — the server build's
    // news_cadence pgEnum has WEEKLY and MONTHLY only. Reconcile before the two
    // codebases share a database.
    newsCadence: defineVocab("newsCadence", "News cadence", [
      { code: "DAILY", label: "Daily" },
      { code: "WEEKLY", label: "Weekly" },
      { code: "MONTHLY", label: "Monthly" },
    ]),

    paymentTerms: defineVocab("paymentTerms", "Payment terms", [
      { code: "DUE_ON_RECEIPT", label: "Due on receipt" },
      { code: "NET15", label: "Net 15" },
      { code: "NET30", label: "Net 30" },
      { code: "NET45", label: "Net 45" },
      { code: "NET60", label: "Net 60" },
      { code: "NET90", label: "Net 90" },
    ]),

    currency: defineVocab("currency", "Currency", [
      { code: "USD", label: "USD — US Dollar" },
      { code: "EUR", label: "EUR — Euro" },
      { code: "GBP", label: "GBP — Pound Sterling" },
      { code: "INR", label: "INR — Indian Rupee" },
      { code: "CAD", label: "CAD — Canadian Dollar" },
      { code: "AUD", label: "AUD — Australian Dollar" },
    ]),

    riskEventType: defineVocab("riskEventType", "Risk event", [
      { code: "ACQUISITION", label: "Acquisition" },
      { code: "MERGER", label: "Merger" },
      { code: "BANKRUPTCY", label: "Bankruptcy" },
      { code: "DISPUTE", label: "Dispute" },
      { code: "NONE", label: "None" },
    ]),

    riskSeverity: defineVocab("riskSeverity", "Severity", [
      { code: "LOW", label: "Low", chip: "chip-slate", rank: 1 },
      { code: "MEDIUM", label: "Medium", chip: "chip-amber", rank: 2 },
      { code: "HIGH", label: "High", chip: "chip-orange", rank: 3 },
      { code: "CRITICAL", label: "Critical", chip: "chip-critical", rank: 4 },
    ]),

    alertStatus: defineVocab("alertStatus", "Alert status", [
      { code: "NEW", label: "New", chip: "chip-red" },
      { code: "NOTIFIED", label: "Notified", chip: "chip-amber" },
      { code: "ACKNOWLEDGED", label: "Acknowledged", chip: "chip-emerald" },
      { code: "DISMISSED", label: "Dismissed", chip: "chip-slate" },
    ]),

    /* --- user administration --- */

    userRole: defineVocab("userRole", "Role", [
      { code: "ADMIN", label: "Administrator", chip: "chip-violet", rank: 4 },
      { code: "APPROVER", label: "Approver", chip: "chip-orange", rank: 3 },
      { code: "BUYER", label: "Buyer", chip: "chip-saint", rank: 2 },
      { code: "VIEWER", label: "Viewer", chip: "chip-slate", rank: 1 },
    ]),

    userStatus: defineVocab("userStatus", "Account status", [
      { code: "ACTIVE", label: "Active", chip: "chip-emerald" },
      { code: "INVITED", label: "Invited", chip: "chip-amber" },
      { code: "DISABLED", label: "Disabled", chip: "chip-red" },
    ]),

        countryIso: defineVocab("countryIso", "Country of origin (ISO)", [
      { code: "US", label: "United States" },
      { code: "CN", label: "China" },
      { code: "MX", label: "Mexico" },
      { code: "CA", label: "Canada" },
      { code: "DE", label: "Germany" },
      { code: "JP", label: "Japan" },
      { code: "KR", label: "South Korea" },
      { code: "TW", label: "Taiwan" },
      { code: "VN", label: "Vietnam" },
      { code: "IN", label: "India" },
      { code: "GB", label: "United Kingdom" },
      { code: "IT", label: "Italy" },
    ]),

    tariffRiskLevel: defineVocab("tariffRiskLevel", "Tariff risk", [
      { code: "LOW", label: "Low", chip: "chip-emerald", rank: 1 },
      { code: "MODERATE", label: "Moderate", chip: "chip-amber", rank: 2 },
      { code: "HIGH", label: "High", chip: "chip-orange", rank: 3 },
      { code: "CRITICAL", label: "Critical", chip: "chip-critical", rank: 4 },
    ]),

  };

  /* ------------------------------------------------------------------ */
  /* Category taxonomy                                                   */
  /* ------------------------------------------------------------------ */

  const TAXONOMY_PROVENANCE = Object.freeze({
    scheme: "UNSPSC",
    complete: false,
    verifiedAgainst:
      "O*NET 30.2 UNSPSC Reference (U.S. Department of Labor / ETA, CC BY 4.0). " +
      "That extract covers segments 10-24 only.",
    note:
      "Nodes with source 'provisional' are unverified and may not be real UNSPSC " +
      "codes. Replace the whole tree with the licensed GS1 US dataset via " +
      "SAINT.ontology.category.loadTaxonomy() before relying on these codes.",
  });

  /** Starter tree. Segment -> family. See the provenance note above. */
  const STARTER_TAXONOMY = [
    {
      code: "12000000",
      title: "Chemicals including Bio Chemicals and Gas Materials",
      source: "onet",
      children: [{ code: "12130000", title: "Explosive materials", source: "onet" }],
    },
    {
      code: "14000000",
      title: "Paper Materials and Products",
      source: "onet",
      children: [{ code: "14110000", title: "Paper products", source: "onet" }],
    },
    {
      code: "23000000",
      title: "Industrial Manufacturing and Processing Machinery and Accessories",
      source: "onet",
      children: [
        { code: "23240000", title: "Metal cutting machinery and accessories", source: "onet" },
        { code: "23250000", title: "Metal forming machinery and accessories", source: "onet" },
        { code: "23260000", title: "Rapid prototyping machinery and accessories", source: "onet" },
        {
          code: "23270000",
          title: "Welding and soldering and brazing machinery and accessories and supplies",
          source: "onet",
        },
        { code: "23280000", title: "Metal treatment machinery", source: "onet" },
        { code: "23290000", title: "Industrial machine tools", source: "onet" },
      ],
    },
    {
      code: "24000000",
      title:
        "Material Handling and Conditioning and Storage Machinery and their Accessories and Supplies",
      source: "onet",
      children: [
        { code: "24100000", title: "Material handling machinery and equipment", source: "onet" },
        { code: "24110000", title: "Containers and storage", source: "provisional" },
        { code: "24120000", title: "Packaging materials", source: "provisional" },
      ],
    },
    {
      code: "31000000",
      title: "Manufacturing Components and Supplies",
      source: "provisional",
      children: [
        { code: "31160000", title: "Hardware", source: "provisional" },
        { code: "31170000", title: "Bearings and bushings and wheels and gears", source: "provisional" },
      ],
    },
    {
      code: "43000000",
      title: "Information Technology Broadcasting and Telecommunications",
      source: "onet",
      children: [
        { code: "43210000", title: "Computer Equipment and Accessories", source: "provisional" },
        {
          code: "43220000",
          title: "Data Voice or Multimedia Network Equipment or Platforms and Accessories",
          source: "provisional",
        },
        { code: "43230000", title: "Software", source: "onet" },
      ],
    },
    {
      code: "44000000",
      title: "Office Equipment and Accessories and Supplies",
      source: "provisional",
      children: [{ code: "44120000", title: "Office supplies", source: "provisional" }],
    },
    {
      code: "72000000",
      title: "Building and Facility Construction and Maintenance Services",
      source: "provisional",
      children: [
        {
          code: "72100000",
          title: "Building construction and support and maintenance and repair services",
          source: "provisional",
        },
      ],
    },
    {
      code: "76000000",
      title: "Industrial Cleaning Services",
      source: "provisional",
      children: [{ code: "76110000", title: "Cleaning and janitorial services", source: "provisional" }],
    },
    {
      code: "78000000",
      title: "Transportation and Storage and Mail Services",
      source: "provisional",
      children: [
        { code: "78100000", title: "Mail and cargo transport", source: "provisional" },
        { code: "78130000", title: "Material packing and handling", source: "provisional" },
        { code: "78140000", title: "Storage", source: "provisional" },
      ],
    },
    {
      code: "80000000",
      title: "Management and Business Professionals and Administrative Services",
      source: "provisional",
      children: [
        { code: "80100000", title: "Management advisory services", source: "provisional" },
        { code: "80110000", title: "Human resources services", source: "provisional" },
      ],
    },
    {
      code: "81000000",
      title: "Engineering and Research and Technology Based Services",
      source: "provisional",
      children: [
        { code: "81110000", title: "Computer services", source: "provisional" },
        { code: "81160000", title: "Information technology service delivery", source: "provisional" },
      ],
    },
  ];

  /**
   * Free-text categories that already exist in seeded/stored records, mapped to
   * codes. This is the migration path off varchar categories: existing rows keep
   * their label and gain a code without anyone re-keying ten suppliers.
   */
  const LEGACY_CATEGORY_ALIASES = {
    "mro & industrial": "23000000",
    "freight & logistics": "78000000",
    "it software": "43230000",
    facilities: "72000000",
    "direct materials": "31000000",
    "professional services": "80100000",
    chemicals: "12000000",
    packaging: "24120000",
    "contingent labour": "80110000",
    "contingent labor": "80110000",
    "it infrastructure": "43220000",
  };

  /** Keyword hints for suggest() — deliberately small and explainable. */
  const SUGGEST_HINTS = [
    { code: "43230000", words: ["software", "saas", "licence", "license", "subscription", "app"] },
    { code: "43210000", words: ["laptop", "desktop", "monitor", "server hardware", "workstation"] },
    { code: "43220000", words: ["network", "datacenter", "data centre", "router", "switch", "colocation"] },
    { code: "81110000", words: ["developer", "consultant", "integration", "implementation"] },
    { code: "80100000", words: ["consulting", "advisory", "strategy", "audit"] },
    { code: "80110000", words: ["staffing", "contractor", "temp", "recruit", "contingent"] },
    { code: "78100000", words: ["freight", "shipping", "courier", "haulage", "logistics"] },
    { code: "78140000", words: ["warehouse", "storage", "3pl"] },
    { code: "72100000", words: ["facilities", "building", "hvac", "maintenance", "repair"] },
    { code: "76110000", words: ["cleaning", "janitorial", "sanitation"] },
    { code: "12000000", words: ["chemical", "solvent", "reagent", "lubricant"] },
    { code: "24120000", words: ["packaging", "carton", "pallet", "crate", "shrink"] },
    { code: "23290000", words: ["machine tool", "tooling", "mro", "spare part", "industrial"] },
    { code: "31160000", words: ["fastener", "bolt", "bearing", "component", "casting"] },
    { code: "44120000", words: ["stationery", "office supply", "printer paper"] },
  ];

  /* ---- index ---- */

  let tree = STARTER_TAXONOMY;
  let provenance = TAXONOMY_PROVENANCE;
  /** @type {Map<string, {code:string,title:string,source:string,parent:string|null}>} */
  let index = new Map();

  function buildIndex() {
    index = new Map();
    tree.forEach((segment) => {
      index.set(segment.code, {
        code: segment.code,
        title: segment.title,
        source: segment.source || "provisional",
        parent: null,
      });
      (segment.children || []).forEach((family) => {
        index.set(family.code, {
          code: family.code,
          title: family.title,
          source: family.source || "provisional",
          parent: segment.code,
        });
      });
    });
  }
  buildIndex();

  /** Replace the starter tree with a real dataset. Same shape: [{code,title,source,children}]. */
  function loadTaxonomy(nodes, meta) {
    if (!Array.isArray(nodes) || nodes.length === 0) {
      throw new Error("loadTaxonomy expects a non-empty array of segment nodes");
    }
    tree = nodes;
    provenance = Object.freeze(Object.assign({}, TAXONOMY_PROVENANCE, { complete: true }, meta || {}));
    buildIndex();
    return index.size;
  }

  function findCategory(code) {
    if (!code) return null;
    return index.get(String(code)) || null;
  }

  /** Is this a code we can stand behind, or a placeholder? */
  function isVerified(code) {
    const node = findCategory(code);
    return Boolean(node && node.source === "onet");
  }

  /** "43000000 › Software" — for display and for audit trails. */
  function pathOf(code) {
    const node = findCategory(code);
    if (!node) return [];
    const chain = [node];
    let cursor = node;
    while (cursor.parent) {
      const parent = index.get(cursor.parent);
      if (!parent) break;
      chain.unshift(parent);
      cursor = parent;
    }
    return chain;
  }

  function pathLabel(code, separator) {
    const sep = separator || " › ";
    return pathOf(code)
      .map((n) => n.title)
      .join(sep);
  }

  /** Substring match on code or title. Returns at most `limit` nodes. */
  function searchCategories(term, limit) {
    const q = String(term || "").trim().toLowerCase();
    const max = limit || 25;
    const out = [];
    for (const node of index.values()) {
      if (out.length >= max) break;
      if (!q || node.code.startsWith(q) || node.title.toLowerCase().includes(q)) out.push(node);
    }
    return out;
  }

  /**
   * Best-effort classification of free text to a category code.
   * Returns { code, title, confidence, basis } or null. Confidence is a crude,
   * explainable score — a word count, not a model probability. It exists so the
   * UI can show WHY a code was suggested rather than asserting a match.
   */
  function suggestCategory(text) {
    const haystack = String(text || "").toLowerCase();
    if (!haystack.trim()) return null;

    const alias = LEGACY_CATEGORY_ALIASES[haystack.trim()];
    if (alias) {
      const node = findCategory(alias);
      if (node) {
        return { code: node.code, title: node.title, confidence: 1, basis: ["exact category alias"] };
      }
    }

    let best = null;
    SUGGEST_HINTS.forEach((hint) => {
      const hits = hint.words.filter((w) => haystack.includes(w));
      if (hits.length === 0) return;
      const score = Math.min(0.95, 0.5 + 0.15 * hits.length);
      if (!best || score > best.confidence) {
        const node = findCategory(hint.code);
        if (node) best = { code: node.code, title: node.title, confidence: score, basis: hits };
      }
    });
    return best;
  }

  /** Map a legacy free-text category to a code, or null when nothing matches. */
  function codeForLegacyCategory(label) {
    if (!label) return null;
    return LEGACY_CATEGORY_ALIASES[String(label).trim().toLowerCase()] || null;
  }

  /** Flat list for <select> rendering: segments followed by their families. */
  function categoryOptions() {
    const out = [];
    tree.forEach((segment) => {
      out.push({ code: segment.code, title: segment.title, depth: 0, source: segment.source || "provisional" });
      (segment.children || []).forEach((family) => {
        out.push({ code: family.code, title: family.title, depth: 1, source: family.source || "provisional" });
      });
    });
    return out;
  }

  SAINT.ontology = {
    VOCAB,
    category: {
      get provenance() {
        return provenance;
      },
      get size() {
        return index.size;
      },
      loadTaxonomy,
      find: findCategory,
      isVerified,
      path: pathOf,
      pathLabel,
      search: searchCategories,
      suggest: suggestCategory,
      codeForLegacyCategory,
      options: categoryOptions,
    },
  };
})(window);
