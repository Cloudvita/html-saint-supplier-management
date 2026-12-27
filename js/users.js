/**
 * SAINT.users — user administration: accounts, roles and permission checks.
 *
 * ============================ READ THIS ============================
 * THIS IS NOT AUTHENTICATION AND IT IS NOT A SECURITY BOUNDARY.
 *
 * This build is a static page with no server. Everything here lives in
 * localStorage, which the person using the browser fully controls: anyone can
 * open devtools and make themselves an administrator in one line. There is no
 * password, no session, no server to verify anything against, and there cannot
 * be one without a backend.
 *
 * What this module genuinely provides:
 *   - a real data model for users, roles and permissions, so the server build
 *     can adopt the same shape without redesigning it
 *   - role-based UI gating, so a demo can be shown from a buyer's or an
 *     approver's point of view
 *   - attribution: records now carry who created them instead of the literal
 *     string "system"
 *
 * What it does NOT provide: any protection whatsoever against a user who does
 * not want to be restricted. When this moves to the server build, the
 * permission matrix below is the part worth keeping; the storage and the
 * "acting as" switcher are not.
 * ===================================================================
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  const { createId, deepClone, debounce } = SAINT.utils;
  const { VOCAB } = SAINT.ontology;

  const USERS_KEY = "saint.users.v1";
  const CURRENT_KEY = "saint.currentUser.v1";
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ------------------------------------------------------------------ */
  /* Permission matrix                                                   */
  /* ------------------------------------------------------------------ */

  /** Every permission the UI can gate on. Keep this list short and specific. */
  const PERMISSIONS = Object.freeze([
    "supplier.view",
    "supplier.create",
    "supplier.edit",
    "alert.view",
    "alert.dismiss",
    "genie.run",
    "user.view",
    "user.manage",
  ]);

  /**
   * Role -> permissions. Deliberately data, not code: a policy owner can change
   * what a Buyer may do without touching a component. Mirrors the deterministic
   * "policy is data, not prompt" rule from the architecture spec.
   */
  const ROLE_PERMISSIONS = Object.freeze({
    ADMIN: Object.freeze(PERMISSIONS.slice()),
    APPROVER: Object.freeze([
      "supplier.view",
      "supplier.edit",
      "alert.view",
      "alert.dismiss",
      "genie.run",
      "user.view",
    ]),
    BUYER: Object.freeze([
      "supplier.view",
      "supplier.create",
      "supplier.edit",
      "alert.view",
      "genie.run",
    ]),
    VIEWER: Object.freeze(["supplier.view", "alert.view"]),
  });

  const SEED_USERS = [
    { name: "Avery Nolan", email: "avery.nolan@example.com", role: "ADMIN", status: "ACTIVE", title: "Head of Procurement" },
    { name: "Priya Raman", email: "priya.raman@example.com", role: "APPROVER", status: "ACTIVE", title: "Category Manager" },
    { name: "Daniel Osei", email: "daniel.osei@example.com", role: "BUYER", status: "ACTIVE", title: "Buyer" },
    { name: "Mei Tanaka", email: "mei.tanaka@example.com", role: "BUYER", status: "INVITED", title: "Buyer" },
    { name: "Tom Whitfield", email: "tom.whitfield@example.com", role: "VIEWER", status: "ACTIVE", title: "Finance Analyst" },
  ];

  function safeParse(json, fallback) {
    if (!json) return fallback;
    try {
      const parsed = JSON.parse(json);
      return parsed ?? fallback;
    } catch {
      return fallback;
    }
  }

  function createUsers() {
    /** @type {Map<string, object>} */
    const users = new Map();
    let currentUserId = null;
    const listeners = new Set();

    function notify() {
      Array.from(listeners).forEach((fn) => {
        try {
          fn();
        } catch (err) {
          console.error("SAINT.users listener failed", err);
        }
      });
    }

    function persist() {
      try {
        localStorage.setItem(USERS_KEY, JSON.stringify(Array.from(users.values())));
        if (currentUserId) localStorage.setItem(CURRENT_KEY, currentUserId);
      } catch (err) {
        console.warn("SAINT.users: persistence failed, continuing in-memory only", err);
      }
    }
    const persistDebounced = debounce(persist, 250);

    function subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }

    function normalizeEmail(email) {
      return String(email || "").trim().toLowerCase();
    }

    function emailTaken(email, exceptId) {
      const target = normalizeEmail(email);
      for (const u of users.values()) {
        if (u.email === target && u.id !== exceptId) return true;
      }
      return false;
    }

    function validate(input, exceptId) {
      const errors = {};
      const name = String(input.name || "").trim();
      if (name.length < 2 || name.length > 120) errors.name = ["Name is required (2-120 characters)"];

      const email = normalizeEmail(input.email);
      if (!email) errors.email = ["Email is required"];
      else if (!EMAIL_RE.test(email)) errors.email = ["Invalid email"];
      else if (emailTaken(email, exceptId)) errors.email = ["That email already has an account"];

      if (!VOCAB.userRole.has(input.role)) errors.role = ["Pick a role"];
      if (input.status && !VOCAB.userStatus.has(input.status)) errors.status = ["Invalid status"];

      return {
        valid: Object.keys(errors).length === 0,
        errors,
        data: {
          name,
          email,
          role: input.role,
          status: VOCAB.userStatus.coerce(input.status, "INVITED"),
          title: String(input.title || "").trim().slice(0, 120) || null,
        },
      };
    }

    function addInternal(input, opts) {
      const { valid, errors, data } = validate(input, null);
      if (!valid) return { ok: false, errors };

      const now = new Date().toISOString();
      const record = {
        id: createId(),
        name: data.name,
        email: data.email,
        title: data.title,
        role: data.role,
        status: data.status,
        createdAt: now,
        updatedAt: now,
        lastActiveAt: null,
      };
      users.set(record.id, record);

      if (!opts || !opts.silent) {
        persistDebounced();
        notify();
      }
      return { ok: true, user: deepClone(record) };
    }

    function addUser(input) {
      return addInternal(input, { silent: false });
    }

    function updateUser(id, input) {
      const existing = users.get(id);
      if (!existing) return { ok: false, errors: { _: ["User not found"] } };

      const { valid, errors, data } = validate(
        { name: input.name ?? existing.name, email: input.email ?? existing.email, role: input.role ?? existing.role, status: input.status ?? existing.status, title: input.title ?? existing.title },
        id
      );
      if (!valid) return { ok: false, errors };

      // Guard: never leave the tenant with no way back in. Checked here rather
      // than in the UI so a direct API call can't bypass it either.
      if ((data.role !== "ADMIN" || data.status !== "ACTIVE") && isLastActiveAdmin(id)) {
        return { ok: false, errors: { role: ["This is the only active administrator — promote someone else first"] } };
      }

      Object.assign(existing, data, { updatedAt: new Date().toISOString() });
      persistDebounced();
      notify();
      return { ok: true, user: deepClone(existing) };
    }

    function isLastActiveAdmin(id) {
      const activeAdmins = Array.from(users.values()).filter(
        (u) => u.role === "ADMIN" && u.status === "ACTIVE"
      );
      return activeAdmins.length === 1 && activeAdmins[0].id === id;
    }

    function setStatus(id, status) {
      return updateUser(id, { status });
    }

    function setRole(id, role) {
      return updateUser(id, { role });
    }

    /** Users newest-first, optionally filtered by search term, role or status. */
    function listUsers({ q, role, status } = {}) {
      let rows = Array.from(users.values());
      const term = String(q || "").trim().toLowerCase();
      if (term) {
        rows = rows.filter((u) =>
          [u.name, u.email, u.title].some((f) => f && f.toLowerCase().includes(term))
        );
      }
      if (VOCAB.userRole.has(role)) rows = rows.filter((u) => u.role === role);
      if (VOCAB.userStatus.has(status)) rows = rows.filter((u) => u.status === status);

      rows.sort((a, b) => {
        const rank = VOCAB.userRole.rankOf(b.role) - VOCAB.userRole.rankOf(a.role);
        if (rank !== 0) return rank;
        return a.name.localeCompare(b.name);
      });
      return rows.map(deepClone);
    }

    function getUser(id) {
      const u = users.get(id);
      return u ? deepClone(u) : null;
    }

    function getCurrentUser() {
      const u = currentUserId ? users.get(currentUserId) : null;
      return u ? deepClone(u) : null;
    }

    /** Switch which user the demo is acting as. Not a login — see the header. */
    function setCurrentUser(id) {
      const u = users.get(id);
      if (!u) return { ok: false };
      if (u.status !== "ACTIVE") return { ok: false, reason: "That account is not active" };
      currentUserId = id;
      u.lastActiveAt = new Date().toISOString();
      persistDebounced();
      notify();
      return { ok: true, user: deepClone(u) };
    }

    /** Permission check for the acting user. Unknown permission => false. */
    function can(permission) {
      const u = getCurrentUser();
      if (!u || u.status !== "ACTIVE") return false;
      const granted = ROLE_PERMISSIONS[u.role];
      return Array.isArray(granted) && granted.indexOf(permission) !== -1;
    }

    function permissionsFor(role) {
      return (ROLE_PERMISSIONS[role] || []).slice();
    }

    /** Short attribution string for createdBy / acknowledgedBy fields. */
    function actorLabel() {
      const u = getCurrentUser();
      return u ? `${u.name} <${u.email}>` : "unattributed";
    }

    function counts() {
      const byRole = {};
      VOCAB.userRole.codes.forEach((c) => (byRole[c] = 0));
      let active = 0;
      users.forEach((u) => {
        byRole[u.role] = (byRole[u.role] || 0) + 1;
        if (u.status === "ACTIVE") active += 1;
      });
      return { total: users.size, active, byRole };
    }

    function load() {
      const stored = safeParse(localStorage.getItem(USERS_KEY), null);
      if (Array.isArray(stored) && stored.length > 0) {
        stored.forEach((u) => {
          // Coerce anything stored by an older version into the current vocabularies.
          u.role = VOCAB.userRole.coerce(u.role, "VIEWER");
          u.status = VOCAB.userStatus.coerce(u.status, "INVITED");
          users.set(u.id, u);
        });
      } else {
        SEED_USERS.forEach((u) => addInternal(u, { silent: true }));
        persist();
      }

      const storedCurrent = localStorage.getItem(CURRENT_KEY);
      if (storedCurrent && users.has(storedCurrent) && users.get(storedCurrent).status === "ACTIVE") {
        currentUserId = storedCurrent;
      } else {
        const firstAdmin = Array.from(users.values()).find(
          (u) => u.role === "ADMIN" && u.status === "ACTIVE"
        );
        currentUserId = firstAdmin ? firstAdmin.id : (Array.from(users.keys())[0] || null);
      }
    }

    load();

    return {
      PERMISSIONS,
      subscribe,
      addUser,
      updateUser,
      setRole,
      setStatus,
      listUsers,
      getUser,
      getCurrentUser,
      setCurrentUser,
      can,
      permissionsFor,
      actorLabel,
      counts,
    };
  }

  SAINT.users = createUsers();
})(window);
