/**
 * SAINT.validation — field rules for supplier input.
 *
 * The controlled vocabularies are no longer declared here. They come from
 * SAINT.ontology.VOCAB, which is the single source of truth shared with the
 * store, the components and the user admin module. The names below are kept as
 * re-exports so existing callers keep working, but adding or removing a value
 * is now a one-line change in js/ontology.js instead of an edit in three files
 * that nothing keeps in step.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  const { VOCAB, category } = SAINT.ontology;

  // Re-exported from the ontology; do not re-declare these literals.
  const companyTypes = VOCAB.companyType.codes;
  const supplierStatuses = VOCAB.supplierStatus.codes;
  const taxClassifications = VOCAB.taxClassification.codes;
  const newsCadences = VOCAB.newsCadence.codes;
  const paymentTermsOptions = VOCAB.paymentTerms.codes;
  const currencyOptions = VOCAB.currency.codes;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const TICKER_RE = /^[A-Za-z.-]+$/;

  function trimmed(v) {
    return typeof v === "string" ? v.trim() : v;
  }

  /**
   * Validates + normalizes raw form input.
   * Returns { valid, errors, data } where `data` holds only clean values —
   * never call this with data you intend to render without re-checking `valid`.
   */
  function validateSupplier(raw) {
    const errors = {};
    const data = {};

    const legalName = trimmed(raw.legalName || "");
    if (legalName.length < 2 || legalName.length > 200) {
      errors.legalName = ["Legal name is required (2-200 characters)"];
    }
    data.legalName = legalName;

    data.dbaName = trimmed(raw.dbaName || "").slice(0, 200) || null;

    data.companyType = VOCAB.companyType.coerce(raw.companyType, "PRIVATE");

    let ticker = trimmed(raw.tickerSymbol || "").toUpperCase();
    if (ticker) {
      if (ticker.length > 12 || !TICKER_RE.test(ticker)) {
        errors.tickerSymbol = ["Invalid ticker"];
      }
    }
    data.tickerSymbol = data.companyType === "PUBLIC" ? ticker || null : null;

    data.taxClassification = VOCAB.taxClassification.coerce(raw.taxClassification, "UNKNOWN");

    data.taxIdType = raw.taxIdType === "SSN" ? "SSN" : "EIN";

    const digits = String(raw.taxId || "").replace(/[^0-9]/g, "");
    if (digits && digits.length !== 9) {
      errors.taxId = ["Tax ID must be 9 digits"];
    }
    data.taxIdDigits = digits || null; // consumed once by the store, then discarded

    data.contactName = trimmed(raw.contactName || "").slice(0, 120) || null;

    const contactEmail = trimmed(raw.contactEmail || "");
    if (contactEmail && !EMAIL_RE.test(contactEmail)) {
      errors.contactEmail = ["Invalid email"];
    }
    data.contactEmail = contactEmail || null;

    data.contactPhone = trimmed(raw.contactPhone || "").slice(0, 40) || null;
    data.website = trimmed(raw.website || "").slice(0, 200) || null;
    data.addressLine1 = trimmed(raw.addressLine1 || "").slice(0, 200) || null;
    data.addressLine2 = trimmed(raw.addressLine2 || "").slice(0, 200) || null;
    data.city = trimmed(raw.city || "").slice(0, 100) || null;
    data.state = trimmed(raw.state || "").slice(0, 60) || null;
    data.postalCode = trimmed(raw.postalCode || "").slice(0, 20) || null;
    data.country = trimmed(raw.country || "USA").slice(0, 60) || "USA";
    data.category = trimmed(raw.category || "").slice(0, 120) || null;

    // Resolve the free-text category to a taxonomy code so spend can be grouped.
    // An explicit code on the input wins; otherwise fall back to the legacy alias
    // table, then to a keyword suggestion. Null when nothing matches — a guess is
    // never silently promoted to a classification.
    if (category.find(raw.categoryCode)) {
      data.categoryCode = String(raw.categoryCode);
      data.categoryCodeSource = "explicit";
    } else {
      const alias = category.codeForLegacyCategory(data.category);
      if (alias) {
        data.categoryCode = alias;
        data.categoryCodeSource = "alias";
      } else {
        const guess = category.suggest(data.category);
        data.categoryCode = guess ? guess.code : null;
        data.categoryCodeSource = guess ? "suggested" : null;
      }
    }
    data.paymentTerms = VOCAB.paymentTerms.coerce(raw.paymentTerms, "NET30");
    data.currency = VOCAB.currency.coerce(raw.currency, "USD");
    data.status = VOCAB.supplierStatus.coerce(raw.status, "DRAFT");
    data.diverseSupplier = Boolean(raw.diverseSupplier);
    data.newsCadence = VOCAB.newsCadence.coerce(raw.newsCadence, "WEEKLY");
    data.marketNews = trimmed(raw.marketNews || "").slice(0, 8000) || null;
    data.newsKeywords = trimmed(raw.newsKeywords || "").slice(0, 300) || null;
    data.alertsEnabled = raw.alertsEnabled !== undefined ? Boolean(raw.alertsEnabled) : true;

    const managerEmail = trimmed(raw.procurementManagerEmail || "");
    if (managerEmail && !EMAIL_RE.test(managerEmail)) {
      errors.procurementManagerEmail = ["Invalid manager email"];
    }
    data.procurementManagerEmail = managerEmail || null;

    return { valid: Object.keys(errors).length === 0, errors, data };
  }

  /** Mask a 9-digit tax id for display: **-***6789 — mirrors maskTaxId() server-side.
   * Accepts either the full digit string (masks then the caller should discard it) or
   * just the last 4 digits, which is all this app persists after creation. */
  function maskTaxId(last4, type) {
    if (!last4) return "—"; // em dash
    return type === "SSN" ? `***-**-${last4}` : `**-***${last4}`;
  }

  SAINT.validation = {
    companyTypes,
    supplierStatuses,
    taxClassifications,
    newsCadences,
    paymentTermsOptions,
    currencyOptions,
    validateSupplier,
    maskTaxId,
  };
})(window);
