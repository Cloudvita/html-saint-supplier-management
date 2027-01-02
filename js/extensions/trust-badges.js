(function () {
  const CONTACT = "support@saintsourcing.tech";

  function addTariffProvenance() {
    if (document.getElementById("saint-tariff-provenance")) return;
    const target =
      document.getElementById("live-tariffs-box") ||
      document.getElementById("saint-world-map-card");
    if (!target || !target.parentElement) return;

    const bar = document.createElement("div");
    bar.id = "saint-tariff-provenance";
    const today = new Date().toISOString().slice(0, 10);
    bar.style.cssText =
      "font-size:12px;color:#333E48;background:#FFF4E0;border:1px solid #FF9900;" +
      "border-radius:6px;padding:8px 12px;margin:8px 0 12px;";
    bar.textContent =
      `Source: USITC / U.S. Census · As of ${today} · ` +
      `Base MFN / historical average only — verify Chapter 99 & final rates with your customs broker.`;
    target.parentElement.insertBefore(bar, target);
  }

  function decorateSupplierRows() {
    const candidates = document.querySelectorAll(
      ".supplier-card, .supplier-row, [data-supplier-id], table tbody tr"
    );
    candidates.forEach((el) => {
      if (el.dataset.saintTrustTagged === "1") return;
      const text = (el.textContent || "").trim();
      if (!text || text.length < 4) return;
      // Only tag rows/cards that look like risk/score items
      if (!/(risk|score|low|moderate|high|critical)/i.test(text)) return;

      el.dataset.saintTrustTagged = "1";
      const wrap = document.createElement("span");
      wrap.style.cssText = "display:inline-flex;gap:8px;align-items:center;margin-left:8px;font-size:11px;";

      const badge = document.createElement("span");
      badge.textContent = "Demo Fixture";
      badge.style.cssText =
        "background:#EDF1F5;color:#333E48;border:1px solid #C9D3DC;" +
        "border-radius:4px;padding:2px 6px;font-weight:600;";

      const subject = encodeURIComponent("S.A.I.N.T. Accuracy Report");
      const body = encodeURIComponent(
        `Please review this supplier/risk entry:\n\n${text.slice(0, 240)}\n\nIssue observed:`
      );
      const flag = document.createElement("a");
      flag.href = `mailto:${CONTACT}?subject=${subject}&body=${body}`;
      flag.textContent = "Report inaccuracy";
      flag.style.cssText = "color:#B86B00;text-decoration:underline;white-space:nowrap;";

      wrap.append(badge, flag);
      const host = el.tagName === "TR" ? el.lastElementChild || el : el;
      host.appendChild(wrap);
    });
  }

  function run() {
    addTariffProvenance();
    decorateSupplierRows();
  }

  const obs = new MutationObserver(run);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      run();
      obs.observe(document.body, { childList: true, subtree: true });
    });
  } else {
    run();
    obs.observe(document.body, { childList: true, subtree: true });
  }
})();
