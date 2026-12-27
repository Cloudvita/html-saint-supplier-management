/**
 * SAINT.components.users — User Administration panel.
 *
 * Renders the account list, the add/edit form, role assignment and the
 * "acting as" switcher. Listeners are delegated on the mount container and
 * bound exactly once in init(), matching the pattern used by the other panels.
 *
 * The panel states plainly, in the UI itself, that this is not authentication.
 * That banner is not decoration — a role switcher with no server behind it
 * would otherwise read as a security control, and it is not one.
 */
(function (global) {
  "use strict";

  const SAINT = (global.SAINT = global.SAINT || {});
  SAINT.components = SAINT.components || {};
  const { escapeHtml, formatDateTime } = SAINT.utils;
  const { VOCAB } = SAINT.ontology;

  // Transient view state — which row is being edited, current filters.
  let editingId = null;
  let filters = { q: "", role: "", status: "" };
  let flash = null; // { kind: "ok" | "err", msg: string }

  function vocabOptions(vocab, selected) {
    return vocab.entries
      .map(
        (e) =>
          `<option value="${escapeHtml(e.code)}"${e.code === selected ? " selected" : ""}>${escapeHtml(e.label)}</option>`
      )
      .join("");
  }

  function roleChip(role) {
    return `<span class="chip ${VOCAB.userRole.chipOf(role)}">${escapeHtml(VOCAB.userRole.labelOf(role))}</span>`;
  }

  function statusChip(status) {
    return `<span class="chip ${VOCAB.userStatus.chipOf(status)}">${escapeHtml(VOCAB.userStatus.labelOf(status))}</span>`;
  }

  function permissionList(role) {
    const perms = SAINT.users.permissionsFor(role);
    if (perms.length === 0) return `<span class="muted">none</span>`;
    return perms.map((p) => `<code class="mono perm-pill">${escapeHtml(p)}</code>`).join(" ");
  }

  function userRow(u, canManage) {
    const isEditing = editingId === u.id;
    const acting = SAINT.users.getCurrentUser();
    const isActing = acting && acting.id === u.id;

    const actions = canManage
      ? `
        <button type="button" class="btn-link" data-action="edit" data-id="${escapeHtml(u.id)}">${isEditing ? "Cancel" : "Edit"}</button>
        ${
          u.status === "DISABLED"
            ? `<button type="button" class="btn-link" data-action="enable" data-id="${escapeHtml(u.id)}">Enable</button>`
            : `<button type="button" class="btn-link" data-action="disable" data-id="${escapeHtml(u.id)}">Disable</button>`
        }
        ${
          u.status === "ACTIVE" && !isActing
            ? `<button type="button" class="btn-link" data-action="act-as" data-id="${escapeHtml(u.id)}">Act as</button>`
            : ""
        }`
      : `<span class="muted">—</span>`;

    const editor = isEditing
      ? `
      <tr class="detail-row">
        <td colspan="6">
          <form class="grid grid-4" data-edit-form data-id="${escapeHtml(u.id)}">
            <div>
              <label class="label" for="edit-name-${escapeHtml(u.id)}">Name</label>
              <input class="input" id="edit-name-${escapeHtml(u.id)}" name="name" value="${escapeHtml(u.name)}" />
            </div>
            <div>
              <label class="label" for="edit-email-${escapeHtml(u.id)}">Email</label>
              <input class="input" id="edit-email-${escapeHtml(u.id)}" name="email" type="email" value="${escapeHtml(u.email)}" />
            </div>
            <div>
              <label class="label" for="edit-role-${escapeHtml(u.id)}">Role</label>
              <select class="input" id="edit-role-${escapeHtml(u.id)}" name="role">${vocabOptions(VOCAB.userRole, u.role)}</select>
            </div>
            <div>
              <label class="label" for="edit-status-${escapeHtml(u.id)}">Status</label>
              <select class="input" id="edit-status-${escapeHtml(u.id)}" name="status">${vocabOptions(VOCAB.userStatus, u.status)}</select>
            </div>
            <div class="col-span-2">
              <label class="label" for="edit-title-${escapeHtml(u.id)}">Job title</label>
              <input class="input" id="edit-title-${escapeHtml(u.id)}" name="title" value="${escapeHtml(u.title || "")}" />
            </div>
            <div class="col-span-2" style="display:flex; align-items:flex-end; gap:8px;">
              <button type="submit" class="btn-primary btn-sm">Save changes</button>
            </div>
            <div class="col-span-4">
              <div class="muted" style="font-size:11px; font-weight:700; text-transform:uppercase; margin-bottom:4px;">Permissions granted by this role</div>
              ${permissionList(u.role)}
            </div>
          </form>
        </td>
      </tr>`
      : "";

    return `
      <tr${isActing ? ' class="row-acting"' : ""}>
        <td>
          <strong>${escapeHtml(u.name)}</strong>
          ${isActing ? `<span class="chip chip-saint" style="margin-left:6px;">acting as</span>` : ""}
          ${u.title ? `<div class="muted" style="font-size:12px;">${escapeHtml(u.title)}</div>` : ""}
        </td>
        <td class="mono" style="font-size:12px;">${escapeHtml(u.email)}</td>
        <td>${roleChip(u.role)}</td>
        <td>${statusChip(u.status)}</td>
        <td class="muted" style="font-size:12px;">${escapeHtml(formatDateTime(u.lastActiveAt) || "never")}</td>
        <td style="white-space:nowrap;">${actions}</td>
      </tr>
      ${editor}`;
  }

  function render(mount) {
    const canManage = SAINT.users.can("user.manage");
    const canView = SAINT.users.can("user.view");
    const acting = SAINT.users.getCurrentUser();
    const stats = SAINT.users.counts();

    if (!canView) {
      // The switcher stays available here on purpose. Acting as a Buyer removes
      // user.view, and without this the demo would strand you with no way back to
      // an administrator short of clearing site data. Leaving it reachable is also
      // the honest thing: this is a demo role switcher, not a privilege boundary,
      // so hiding it would imply an enforcement that does not exist.
      const switchable = SAINT.users
        .listUsers({ status: "ACTIVE" })
        .filter((u) => !acting || u.id !== acting.id);

      mount.innerHTML = `
        <div class="card card-pad empty">
          <p><strong>${escapeHtml(VOCAB.userRole.labelOf(acting ? acting.role : ""))}</strong> accounts cannot view user administration.</p>
          <p class="muted" style="font-size:12px; margin-bottom:12px;">
            Acting as ${escapeHtml(acting ? acting.name : "nobody")}. The role matrix grants
            <code class="mono">user.view</code> to administrators and approvers only.
          </p>
          ${
            switchable.length
              ? `<div class="switch-back">
                   <span class="muted" style="font-size:12px;">Act as:</span>
                   ${switchable
                     .map(
                       (u) =>
                         `<button type="button" class="btn-link" data-action="act-as" data-id="${escapeHtml(u.id)}">${escapeHtml(u.name)} · ${escapeHtml(VOCAB.userRole.labelOf(u.role))}</button>`
                     )
                     .join("")}
                 </div>`
              : ""
          }
        </div>`;
      return;
    }

    const rows = SAINT.users.listUsers(filters);

    mount.innerHTML = `
      <div class="note note-warn" role="note">
        <strong>This is not authentication.</strong>
        This build is a static page with no server, so accounts and roles live in
        this browser's localStorage and anyone can edit them with devtools. Roles
        here gate the UI for demonstration and give records real attribution — they
        protect nothing. Real enforcement needs the server build.
      </div>

      <div class="flex-between" style="margin:14px 0 10px;">
        <h2 class="section-title" style="margin:0;">User Administration</h2>
        <span class="muted" style="font-size:12px;">
          ${stats.total} account${stats.total === 1 ? "" : "s"} · ${stats.active} active ·
          ${escapeHtml(String(stats.byRole.ADMIN || 0))} admin
        </span>
      </div>

      <div class="card card-pad" style="margin-bottom:14px;">
        <div class="grid grid-4">
          <div>
            <label class="label" for="u-filter-q">Search</label>
            <input class="input" id="u-filter-q" data-filter="q" value="${escapeHtml(filters.q)}" placeholder="Name, email or title" />
          </div>
          <div>
            <label class="label" for="u-filter-role">Role</label>
            <select class="input" id="u-filter-role" data-filter="role">
              <option value="">All roles</option>${vocabOptions(VOCAB.userRole, filters.role)}
            </select>
          </div>
          <div>
            <label class="label" for="u-filter-status">Status</label>
            <select class="input" id="u-filter-status" data-filter="status">
              <option value="">All statuses</option>${vocabOptions(VOCAB.userStatus, filters.status)}
            </select>
          </div>
          <div style="display:flex; align-items:flex-end;">
            <span class="muted" style="font-size:12px;">
              Acting as <strong>${escapeHtml(acting ? acting.name : "nobody")}</strong>
              ${acting ? roleChip(acting.role) : ""}
            </span>
          </div>
        </div>
      </div>

      ${flash ? `<div class="flash flash-${flash.kind === "ok" ? "ok" : "err"}">${escapeHtml(flash.msg)}</div>` : ""}

      ${
        canManage
          ? `
      <div class="card card-pad" style="margin-bottom:14px;">
        <h3 class="section-title" style="margin-top:0;">Invite a user</h3>
        <form class="grid grid-4" id="user-add-form">
          <div>
            <label class="label" for="new-name">Name</label>
            <input class="input" id="new-name" name="name" placeholder="Jordan Blake" />
          </div>
          <div>
            <label class="label" for="new-email">Email</label>
            <input class="input" id="new-email" name="email" type="email" placeholder="jordan.blake@example.com" />
          </div>
          <div>
            <label class="label" for="new-role">Role</label>
            <select class="input" id="new-role" name="role">${vocabOptions(VOCAB.userRole, "BUYER")}</select>
          </div>
          <div>
            <label class="label" for="new-title">Job title</label>
            <input class="input" id="new-title" name="title" placeholder="Buyer" />
          </div>
          <div class="col-span-4" id="user-add-errors"></div>
          <div class="col-span-4">
            <button type="submit" class="btn-primary">Add user</button>
          </div>
        </form>
      </div>`
          : ""
      }

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Last active</th><th>Actions</th></tr>
          </thead>
          <tbody>
            ${
              rows.length === 0
                ? `<tr><td colspan="6" class="empty">No users match these filters.</td></tr>`
                : rows.map((u) => userRow(u, canManage)).join("")
            }
          </tbody>
        </table>
      </div>

      <div class="card card-pad mt-4">
        <h3 class="section-title" style="margin-top:0;">Role permissions</h3>
        <table>
          <thead><tr><th>Role</th><th>Grants</th></tr></thead>
          <tbody>
            ${VOCAB.userRole.entries
              .map((r) => `<tr><td>${roleChip(r.code)}</td><td>${permissionList(r.code)}</td></tr>`)
              .join("")}
          </tbody>
        </table>
      </div>
    `;
  }

  function showErrors(container, errors) {
    const msgs = Object.entries(errors || {}).map(
      ([field, list]) => `<li><strong>${escapeHtml(field)}</strong>: ${escapeHtml((list || []).join(", "))}</li>`
    );
    container.innerHTML = msgs.length
      ? `<ul class="field-error" style="margin:0; padding-left:18px;">${msgs.join("")}</ul>`
      : "";
  }

  function init() {
    const mount = document.getElementById("users-mount");
    if (!mount) return;

    mount.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-action]");
      if (!btn || !mount.contains(btn)) return;
      const id = btn.dataset.id;
      flash = null;

      switch (btn.dataset.action) {
        case "edit":
          editingId = editingId === id ? null : id;
          render(mount);
          break;
        case "disable": {
          const res = SAINT.users.setStatus(id, "DISABLED");
          if (!res.ok) flash = { kind: "err", msg: Object.values(res.errors)[0][0] };
          render(mount);
          break;
        }
        case "enable": {
          const res = SAINT.users.setStatus(id, "ACTIVE");
          if (!res.ok) flash = { kind: "err", msg: Object.values(res.errors)[0][0] };
          render(mount);
          break;
        }
        case "act-as": {
          const res = SAINT.users.setCurrentUser(id);
          if (!res.ok) flash = { kind: "err", msg: res.reason || "Could not switch user" };
          render(mount);
          break;
        }
        default:
          break;
      }
    });

    mount.addEventListener("input", (e) => {
      const field = e.target.closest("[data-filter]");
      if (!field || !mount.contains(field)) return;
      filters[field.dataset.filter] = field.value;
      const cursorId = field.id;
      const selStart = field.selectionStart;
      render(mount);
      // Restore focus/caret after the re-render so typing in the search box works.
      const next = document.getElementById(cursorId);
      if (next) {
        next.focus();
        if (selStart !== null && typeof next.setSelectionRange === "function") {
          try {
            next.setSelectionRange(selStart, selStart);
          } catch {
            /* number/select inputs don't support selection ranges */
          }
        }
      }
    });

    mount.addEventListener("change", (e) => {
      const field = e.target.closest("select[data-filter]");
      if (!field || !mount.contains(field)) return;
      filters[field.dataset.filter] = field.value;
      render(mount);
    });

    mount.addEventListener("submit", (e) => {
      const form = e.target.closest("form");
      if (!form || !mount.contains(form)) return;
      e.preventDefault();
      flash = null;

      if (form.id === "user-add-form") {
        const payload = {
          name: form.querySelector('[name="name"]').value,
          email: form.querySelector('[name="email"]').value,
          role: form.querySelector('[name="role"]').value,
          title: form.querySelector('[name="title"]').value,
          status: "INVITED",
        };
        const res = SAINT.users.addUser(payload);
        if (!res.ok) {
          showErrors(document.getElementById("user-add-errors"), res.errors);
          return;
        }
        flash = { kind: "ok", msg: `Invited ${res.user.name} as ${VOCAB.userRole.labelOf(res.user.role)}.` };
        render(mount);
        return;
      }

      if (form.hasAttribute("data-edit-form")) {
        const id = form.dataset.id;
        const res = SAINT.users.updateUser(id, {
          name: form.querySelector('[name="name"]').value,
          email: form.querySelector('[name="email"]').value,
          role: form.querySelector('[name="role"]').value,
          status: form.querySelector('[name="status"]').value,
          title: form.querySelector('[name="title"]').value,
        });
        if (!res.ok) {
          flash = { kind: "err", msg: Object.values(res.errors)[0][0] };
          render(mount);
          return;
        }
        editingId = null;
        flash = { kind: "ok", msg: `Updated ${res.user.name}.` };
        render(mount);
      }
    });

    render(mount);
    SAINT.users.subscribe(() => render(mount));
  }

  SAINT.components.users = { init };
})(window);
