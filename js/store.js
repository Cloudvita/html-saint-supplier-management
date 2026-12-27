/**
 * SAINT.store — the app's single source of truth.
 *
 * Design notes:
 * - Suppliers/alerts are kept in Map()s keyed by id for O(1) lookup/update
 *   instead of scanning arrays on every render.
 * - Persistence to localStorage is debounced so rapid changes (e.g. dismissing
 *   several alerts) coalesce into one write instead of one per mutation.
 * - A minimal pub/sub lets UI modules re-render on change without polling;
 *   subscribe() returns an unsubscribe function so listeners can always be
 *   torn down cleanly (no accumulating callbacks across hot-reloads/tests).
 * - Raw tax IDs are never retained: validateSupplier() extracts the digits,
 *   the store immediately reduces them to { taxIdType, taxIdLast4 } and the
 *   digit string is discarded before this function returns.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  const { createId, deepClone, debounce } = SAINT.utils;
  const { validateSupplier, maskTaxId } = SAINT.validation;
  const { buildDemoRows, generateNewsDigest } = SAINT.demoData;
  const { category } = SAINT.ontology;

  /** Who to attribute a write to. Replaces the old literal "system". Defensive
   * because the store is also loaded by unit scripts that don't boot users.js. */
  function actor() {
    return (SAINT.users && SAINT.users.actorLabel()) || "system";
  }

  const STORAGE_KEY = "saint.suppliers.v1";
  const ALERTS_KEY = "saint.alerts.v1";
  const SEQ_KEY = "saint.supplierSeq.v1";
  const DEMO_MANAGER_EMAIL = "procurement.manager@example.com";

  function safeParse(json, fallback) {
    if (!json) return fallback;
    try {
      const parsed = JSON.parse(json);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function createStore() {
    /** @type {Map<string, object>} */
    const suppliers = new Map();
    /** @type {Map<string, object>} */
    const alerts = new Map();
    let seq = 0;
    const listeners = new Set();

    function notify() {
      // Iterate a snapshot so a listener that unsubscribes mid-notify can't
      // mutate the Set out from under this loop.
      Array.from(listeners).forEach((fn) => {
        try {
          fn();
        } catch (err) {
          console.error("SAINT.store listener failed", err);
        }
      });
    }

    function persist() {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(suppliers.values())));
        localStorage.setItem(ALERTS_KEY, JSON.stringify(Array.from(alerts.values())));
        localStorage.setItem(SEQ_KEY, String(seq));
      } catch (err) {
        // Quota exceeded or storage disabled (private browsing, etc.) — the
        // in-memory state is still correct, just not durable. Don't throw.
        console.warn("SAINT.store: persistence failed, continuing in-memory only", err);
      }
    }
    const persistDebounced = debounce(persist, 250);

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function load() {
      const storedSuppliers = safeParse(localStorage.getItem(STORAGE_KEY), null);
      const storedAlerts = safeParse(localStorage.getItem(ALERTS_KEY), null);
      const storedSeq = Number(localStorage.getItem(SEQ_KEY) || 0);

      if (Array.isArray(storedSuppliers) && storedSuppliers.length > 0) {
        storedSuppliers.forEach((s) => suppliers.set(s.id, s));
        (storedAlerts || []).forEach((a) => alerts.set(a.id, a));
        seq = Number.isFinite(storedSeq) ? storedSeq : storedSuppliers.length;
      } else {
        seedDemoData();
      }
    }

    function seedDemoData() {
      const rows = buildDemoRows(DEMO_MANAGER_EMAIL);
      rows.forEach((row) => {
        addSupplierInternal(row, { silent: true });
      });
      persist();
    }

    function nextSupplierCode() {
      seq += 1;
      return `SUP-${String(seq).padStart(6, "0")}`;
    }

    function toPublicSupplier(s) {
      // Defensive copy — callers (renderers) must never receive a live
      // reference they could mutate behind the store's back.
      return deepClone(s);
    }

    function addSupplierInternal(rawFields, opts) {
      const { valid, errors, data } = validateSupplier(rawFields);
      if (!valid) return { ok: false, errors };

      const now = new Date().toISOString();
      const taxIdLast4 = data.taxIdDigits ? data.taxIdDigits.slice(-4) : null;
      const record = {
        id: createId(),
        supplierCode: nextSupplierCode(),
        legalName: data.legalName,
        dbaName: data.dbaName,
        companyType: data.companyType,
        tickerSymbol: data.tickerSymbol,
        taxClassification: data.taxClassification,
        taxIdType: taxIdLast4 ? data.taxIdType : null,
        taxIdLast4, // full tax id is never stored — only the last 4 digits + type
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone,
        website: data.website,
        addressLine1: data.addressLine1,
        addressLine2: data.addressLine2,
        city: data.city,
        state: data.state,
        postalCode: data.postalCode,
        country: data.country,
        category: data.category,
        categoryCode: data.categoryCode,
        categoryCodeSource: data.categoryCodeSource,
        paymentTerms: data.paymentTerms,
        currency: data.currency,
        status: data.status,
        diverseSupplier: data.diverseSupplier,
        newsCadence: data.newsCadence,
        marketNews: data.marketNews,
        marketNewsUpdated: data.marketNews ? now : null,
        newsKeywords: data.newsKeywords,
        alertsEnabled: data.alertsEnabled,
        procurementManagerEmail: data.procurementManagerEmail,
        w9: rawFields.w9Draft
          ? {
              fileName: rawFields.w9Draft.fileName,
              contentType: rawFields.w9Draft.contentType,
              sizeBytes: rawFields.w9Draft.sizeBytes,
              simulated: true,
            }
          : null,
        createdAt: now,
        updatedAt: now,
        createdBy: actor(),
        updatedBy: actor(),
      };
      suppliers.set(record.id, record);

      if (!opts || !opts.silent) {
        persistDebounced();
        notify();
      }
      return { ok: true, supplier: toPublicSupplier(record) };
    }

    function addSupplier(rawFields) {
      return addSupplierInternal(rawFields, { silent: false });
    }

    function getSupplier(id) {
      const s = suppliers.get(id);
      return s ? toPublicSupplier(s) : null;
    }

    function openAlertsFor(supplierId) {
      return Array.from(alerts.values())
        .filter((a) => a.supplierId === supplierId && (a.status === "NEW" || a.status === "NOTIFIED"))
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    /** List suppliers newest-first, optionally filtered — mirrors GET /api/suppliers. */
    function listSuppliers({ q, companyType, limit } = {}) {
      let rows = Array.from(suppliers.values());

      const term = (q || "").trim().toLowerCase();
      if (term) {
        rows = rows.filter((s) =>
          [s.legalName, s.dbaName, s.supplierCode, s.category].some(
            (field) => field && field.toLowerCase().includes(term)
          )
        );
      }
      if (companyType === "PUBLIC" || companyType === "PRIVATE") {
        rows = rows.filter((s) => s.companyType === companyType);
      }

      rows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      const total = rows.length;
      if (limit) rows = rows.slice(0, limit);

      const withAlerts = rows.map((s) => ({
        ...toPublicSupplier(s),
        taxIdMasked: maskTaxId(s.taxIdLast4, s.taxIdType),
        categoryPath: s.categoryCode ? category.pathLabel(s.categoryCode) : null,
        categoryVerified: s.categoryCode ? category.isVerified(s.categoryCode) : false,
        riskAlerts: openAlertsFor(s.id),
      }));

      return { rows: withAlerts, total };
    }

    const SEVERITY_THRESHOLD = { LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3 };

    /** Shared by refreshSupplierNews() and runGenieScanAll(): pulls a fresh digest
     * for one supplier and raises risk alerts (MEDIUM+) when it opted in. Mutates
     * the record in place but never persists/notifies — callers own that. */
    function applyNewsRefresh(s) {
      const { digest, riskEvents } = generateNewsDigest(s.legalName, s.newsCadence, s.newsKeywords, s.tickerSymbol);
      s.marketNews = digest;
      s.marketNewsUpdated = new Date().toISOString();
      s.updatedAt = s.marketNewsUpdated;
      s.updatedBy = actor();

      const createdAlerts = [];
      if (s.alertsEnabled) {
        riskEvents
          .filter((e) => SEVERITY_THRESHOLD[e.severity] >= SEVERITY_THRESHOLD.MEDIUM)
          .forEach((e) => {
            const alert = {
              id: createId(),
              supplierId: s.id,
              eventType: e.eventType,
              severity: e.severity,
              title: e.headline,
              detail: null,
              sourceUrl: null,
              status: "NEW",
              createdAt: new Date().toISOString(),
            };
            alerts.set(alert.id, alert);
            createdAlerts.push(alert);
          });
      }
      return { riskEvents, createdAlerts };
    }

    /** Simulated "pull latest news" — writes marketNews and raises risk alerts
     * for anything at MEDIUM severity or above, when the supplier opted in. */
    function refreshSupplierNews(id) {
      const s = suppliers.get(id);
      if (!s) return { ok: false, error: "Supplier not found" };

      const { riskEvents, createdAlerts } = applyNewsRefresh(s);
      persistDebounced();
      notify();
      return { ok: true, supplier: toPublicSupplier(s), newAlerts: createdAlerts, riskEvents };
    }

    /** Preview a digest without persisting anything — used by the Add Supplier form's
     * "Pull news" button before the supplier record exists. */
    function previewNews(companyName, ticker, keywords, cadence) {
      return generateNewsDigest(companyName, cadence, keywords, ticker);
    }

    function runGenieScanAll() {
      const results = Array.from(suppliers.values()).map((s) => {
        const { createdAlerts } = applyNewsRefresh(s);
        return { supplierId: s.id, newAlerts: createdAlerts };
      });
      persistDebounced();
      notify();
      return results;
    }

    function listOpenAlerts() {
      const SEVERITY_RANK = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1 };
      return Array.from(alerts.values())
        .filter((a) => a.status === "NEW" || a.status === "NOTIFIED")
        .sort((a, b) => {
          const rankDiff = (SEVERITY_RANK[b.severity] || 0) - (SEVERITY_RANK[a.severity] || 0);
          if (rankDiff !== 0) return rankDiff;
          return new Date(b.createdAt) - new Date(a.createdAt);
        })
        .map((a) => {
          const supplier = suppliers.get(a.supplierId);
          return {
            ...a,
            supplier: supplier
              ? { legalName: supplier.legalName, supplierCode: supplier.supplierCode }
              : { legalName: "Unknown supplier", supplierCode: "—" },
          };
        });
    }

    function dismissAlert(id) {
      const a = alerts.get(id);
      if (!a) return;
      a.status = "DISMISSED";
      // Alert disposition is audit evidence — record who closed it and when.
      a.decidedBy = actor();
      a.decidedAt = new Date().toISOString();
      persistDebounced();
      notify();
    }

    function dismissAllOpenAlerts() {
      let changed = false;
      alerts.forEach((a) => {
        if (a.status === "NEW" || a.status === "NOTIFIED") {
          a.status = "DISMISSED";
          a.decidedBy = actor();
          a.decidedAt = new Date().toISOString();
          changed = true;
        }
      });
      if (changed) {
        persistDebounced();
        notify();
      }
    }

    function totalSupplierCount() {
      return suppliers.size;
    }

    load();

    return {
      subscribe,
      addSupplier,
      getSupplier,
      listSuppliers,
      totalSupplierCount,
      refreshSupplierNews,
      previewNews,
      runGenieScanAll,
      listOpenAlerts,
      dismissAlert,
      dismissAllOpenAlerts,
    };
  }

  SAINT.store = createStore();
})(window);
