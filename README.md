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
js/app.js               Tab wiring + boots every component
```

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
