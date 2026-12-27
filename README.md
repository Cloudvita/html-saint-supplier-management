# SAINT Supplier Management — Static HTML Build

A full rebuild of the supplier management module using **plain HTML, CSS, and
vanilla JavaScript only** — no Node.js, no build step, no framework, no
server required. Open `index.html` (or serve the folder) and it runs
entirely in the browser.

## Launching it

Any of these work:

- **Double-click `index.html`** and open it directly in a browser.
- **Any static file server**, e.g. from this folder: `python3 -m http.server 8080`
  then visit `http://localhost:8080`.
- **Any static host** (GitHub Pages, Netlify, Vercel static, S3 + CloudFront,
  an nginx container, etc.) — just upload this folder as-is. There is nothing
  to build, install, or configure.

## What's here

```
index.html            Page shell + the static Add Supplier form markup
css/styles.css         All styling (no external stylesheet/CDN dependency)
js/utils.js            id generation, HTML escaping, debounce, deep clone
js/validation.js        Field validation rules (mirrors the original Zod schema)
js/demo-data.js         Seed suppliers + simulated market-news/W-9 generators
js/store.js             In-memory + localStorage data layer, pub/sub
js/components/alerts.js Risk Alerts tab
js/components/form.js   Add Supplier tab
js/components/table.js  Suppliers tab (search/filter/expand)
js/components/genie.js  AI Genie tab (bulk simulated news scan)
js/ontology.js          Controlled vocabularies + procurement category taxonomy
js/users.js             User accounts, roles, permission matrix (NOT auth — see below)
js/components/users.js  User Administration tab
js/app.js               Tab wiring + boots every component
```

Load order matters: `ontology.js` defines the vocabularies that `validation.js`,
`users.js` and `store.js` all read, and `users.js` must precede `store.js`
because the store stamps `createdBy` on seeded records as it loads.

Everything attaches to a single global, `window.SAINT`, to avoid polluting
the global namespace while still working as plain `<script>` tags (no
bundler, no ES module CORS restrictions on `file://`).

## Data storage

Supplier and alert records live in `localStorage`, under the `saint.*.v1`
keys. There is no backend and no network call in this build — refreshing
the page keeps your data; clearing site data (or using a private window)
resets it back to the seeded demo suppliers.

**Security note on sensitive data:** the tax ID field is validated and then
immediately reduced to its last 4 digits (`taxIdLast4`) before anything is
stored — the full 9-digit value is never written to localStorage or held
onto after the save completes, mirroring the "mask before it ever reaches
storage" approach of the original server-rendered app.

## What's simulated (and why)

The original app called out to Amazon Textract (W-9 OCR), a live news API,
and Amazon SES (email alerts) — all of which need server-held credentials.
A static HTML page has nowhere secret to keep those credentials, so shipping
real calls to those services from the browser would mean embedding API keys
in public, readable JavaScript. Instead:

- **W-9 upload** reads only the file's *name/type/size* (never its bytes)
  and makes a best-effort guess at the legal name from the filename. It is
  clearly labeled "simulated" in the UI.
- **Market news / risk events** are generated locally from a small phrase
  bank, seeded deterministically per company/day so repeated pulls in a demo
  don't feel random. Every digest is prefixed `SIMULATED MARKET BRIEF`.
- **Email notifications** are not sent; risk alerts are simply recorded and
  shown in the Risk Alerts tab.

To wire in the real integrations, replace the calls in `js/demo-data.js`
(`generateNewsDigest`, `simulateW9Extraction`) with `fetch()` calls to your
own backend endpoints that hold the actual AWS/news-API credentials —
never call Textract, SES, or a paid news API directly from browser code.

## Ontology

`js/ontology.js` is the single source of truth for every controlled vocabulary
in the app — company type, supplier status, tax classification, news cadence,
payment terms, currency, risk event, severity, alert status, user role, user
status. Nothing else declares those lists.

This replaced real duplication. The same vocabularies had been written out
independently in the server build's pgEnums, its Zod lists, and this build's
`js/validation.js`, with nothing keeping them in step — and they had already
drifted: this build grew a `DAILY` news cadence plus `paymentTerms` and
`currency` lists the server enums never had. Literal string unions match until
the day they don't. Adding a value is now a one-line change in one file.

Each vocabulary exposes `codes`, `has()`, `labelOf()`, `chipOf()`, `rankOf()`
and `coerce(value, fallback)`, so untrusted input is narrowed in one place
rather than by an `includes()` check written out at each call site.

### Category taxonomy

`category` used to be free text, which makes spend analytics impossible — "IT
Software" and "Software - IT" stay different categories forever. Categories now
resolve to codes, and suppliers carry `categoryCode` alongside the original
label. Existing records migrate through an alias table, so the ten seeded
suppliers gained codes without anyone re-keying them.

**The bundled taxonomy is a starter subset, not the UNSPSC dataset.** Every node
carries a `source`:

| `source` | Meaning |
|---|---|
| `onet` | Verified verbatim against the [O*NET 30.2 UNSPSC Reference](https://www.onetcenter.org/dictionary/30.2/text/unspsc_reference.html) (U.S. Department of Labor / ETA, CC BY 4.0). Code and title are exact. |
| `provisional` | Plausible but **unverified** — it may not be a real UNSPSC code. |

That O*NET extract only covers segments 10–24 (physical goods), so every
service segment here — logistics, facilities, professional services, staffing —
is provisional. The UI marks provisional codes so a guess is never mistaken for
a commodity code.

Before relying on these codes, replace the tree with the licensed UNSPSC
dataset from GS1 US:

```js
SAINT.ontology.category.loadTaxonomy(nodes, { complete: true, scheme: "UNSPSC v26" });
// nodes: [{ code, title, source, children: [{ code, title, source }] }]
```

`suggest(text)` returns `{ code, title, confidence, basis }` where `basis` lists
the words that matched. The confidence is a word count, not a model probability
— it exists so the UI can show *why* a code was proposed rather than asserting
a match.

## User administration

The **Users** tab manages accounts, roles and permissions, and sets which user
the demo is acting as. Records now carry real attribution: `createdBy`,
`updatedBy`, and `decidedBy`/`decidedAt` on dismissed alerts, replacing the
literal string `"system"`.

### This is not authentication

**It is not a security boundary and it must not be presented as one.** This is a
static page with no server. Accounts and roles live in `localStorage`, which the
person using the browser fully controls — anyone can open devtools and make
themselves an administrator in one line. There is no password, no session, and
nothing to verify against without a backend.

What it does provide: a data model for users, roles and permissions that the
server build can adopt unchanged; role-based UI gating, so the product can be
demonstrated from a buyer's or an approver's point of view; and attribution on
records. The role switcher stays reachable even for roles without `user.view`,
deliberately — hiding it would imply an enforcement that does not exist, and
would otherwise strand a demo outside the admin role.

### Roles

| Role | Grants |
|---|---|
| Administrator | everything, including `user.manage` |
| Approver | view/edit suppliers, view and dismiss alerts, run the Genie, `user.view` |
| Buyer | view/create/edit suppliers, view alerts, run the Genie |
| Viewer | view suppliers and alerts |

The matrix lives in `ROLE_PERMISSIONS` in `js/users.js` as data, not code, so
changing what a Buyer may do needs no component edit. One rule is enforced in
the data layer rather than the UI, so a direct call can't bypass it either: the
last active administrator cannot be demoted or disabled.

## Design notes (best practices applied)

- **Data structures:** suppliers/alerts are kept in `Map()`s keyed by id for
  O(1) lookup instead of scanning arrays; a monotonically increasing
  counter (not `Array.length`) generates supplier codes so they stay stable
  even if deletion is added later.
- **Memory handling:** all list/table rendering uses **event delegation** —
  one listener per container, bound once at startup — instead of attaching
  a new listener to every row on every re-render, which is the most common
  source of DOM listener leaks in hand-rolled UI code. Debounced
  localStorage writes coalesce rapid mutations into a single write.
- **Security:** every piece of user-supplied text is passed through
  `escapeHtml()` before being interpolated into an HTML template string, a
  strict `Content-Security-Policy` meta tag blocks inline scripts and any
  network connection, and there are no `eval`/`Function`/`innerHTML`-with-
  raw-input call sites anywhere in the codebase.
- **Validation:** `js/validation.js` mirrors the original Zod schema's rules
  (required/optional fields, max lengths, email/ticker patterns, 9-digit tax
  ID) so data accepted here would also pass the original server schema.
