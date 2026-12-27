/**
 * SAINT app entry point — wires up tab navigation and mounts every component
 * exactly once. No framework, no virtual DOM: each component owns a fixed
 * DOM region and re-renders only itself in response to store changes.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});

  function initTabs() {
    const tabsNav = document.getElementById("tabs");
    const buttons = Array.from(tabsNav.querySelectorAll(".tab-btn"));
    const panels = {
      alerts: document.getElementById("panel-alerts"),
      add: document.getElementById("panel-add"),
      suppliers: document.getElementById("panel-suppliers"),
      genie: document.getElementById("panel-genie"),
      users: document.getElementById("panel-users"),
    };

    function activate(key) {
      buttons.forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === key)));
      Object.entries(panels).forEach(([k, el]) => {
        el.hidden = k !== key;
      });
    }

    tabsNav.addEventListener("click", (e) => {
      const btn = e.target.closest(".tab-btn");
      if (!btn) return;
      activate(btn.dataset.tab);
    });

    activate("alerts");
  }

  /** Header indicator showing which user the demo is acting as. */
  function initActingAsChip() {
    const chip = document.getElementById("acting-as-chip");
    if (!chip) return;
    const { VOCAB } = SAINT.ontology;

    function render() {
      const u = SAINT.users.getCurrentUser();
      if (!u) {
        chip.textContent = "";
        chip.removeAttribute("title");
        return;
      }
      chip.textContent = `${u.name} · ${VOCAB.userRole.labelOf(u.role)}`;
      chip.title = "Acting as this user. Change it on the Users tab — this is a demo role, not a login.";
    }

    render();
    SAINT.users.subscribe(render);
  }
  const panels = {
      about: document.getElementById("panel-about"),
      alerts: document.getElementById("panel-alerts"),
      add: document.getElementById("panel-add"),
      suppliers: document.getElementById("panel-suppliers"),
      genie: document.getElementById("panel-genie"),
      users: document.getElementById("panel-users"),
          about: document.getElementById("panel-about"),
      alerts: document.getElementById("panel-alerts"),
      add: document.getElementById("panel-add"),
      suppliers: document.getElementById("panel-suppliers"),
      genie: document.getElementById("panel-genie"),
      tariffs: document.getElementById("panel-tariffs"),
      users: document.getElementById("panel-users"),

    };

  function boot() {
    initTabs();
    SAINT.components.alerts.init();
    SAINT.components.form.init();
    SAINT.components.table.init();
    SAINT.components.genie.init();
    SAINT.components.users.init();
    SAINT.components.tariffs.init();
    initActingAsChip();
    activate("about")
        

  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})(window);
