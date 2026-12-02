# Virtual Marketplace (with the Brijman eyewear shop)

## Marketplace

- `/` is the marketplace (`index.html`, `src/market/main.js`, `art.js`, `market.css`); the shop list is `shared/marketplace.js` (`SHOPS` for the page, `SHOP_BUILDS` for the build). No three.js on this page.
- `/furniture/` is the furniture shop (`furniture/index.html`, `src/furniture/`): ten flat-pack pieces described part by part in mm in `catalogue.js` (one source for the 3D model, parts list, assembly steps and AR size), `model.js` (three.js parts), `viewer.js` (assembled, step-by-step and exploded views; renders only while something moves), `ar.js` (WebXR hit-test on Android, USDZ Quick Look on iPhone, camera preview elsewhere), `main.js` (catalogue, piece page, guide, bag `furniture-bag-v1`; pages by hash: `#/p/<id>`, `#/p/<id>/guide/<n>`). `tests/unit/furniture.test.js` checks every part is used in exactly one step and the parts make up the stated size; `tests/mobile/furniture.spec.js` runs the shop on 16 profiles.
- `/eyewear/` is the Brijman shop (`eyewear/index.html`, everything under `src/` except `src/market/`, the API). Vite builds both pages (`build.rollupOptions.input`).
- `/opticals/` (Brijman Opticals salon), `/clothing/` (Taana) and `/jewellery/` (Kanak) are separate Vite projects in `shops/<folder>/`, each with its own `package.json`, lockfile, tests, `CLAUDE.md` and `NY` namespace. Read that `CLAUDE.md` before changing a shop. `scripts/build-shops.mjs` (run by `predev` and `prebuild`) installs each with `npm ci` and builds it with `--base=/<path>/` into `public/<path>/` (gitignored), so the main dev server and build serve it. It skips an unchanged shop; on Vercel or with `--force` it always builds. Run a shop's own tests inside its folder (`cd shops/<folder> && npm test`).
- Never add npm workspaces: each shop must keep installing from its own lockfile.
- `vercel.json`: the site rule `/((?!clothing|jewellery|opticals).*)` and the shop rule `/(clothing|jewellery|opticals)/(.*)` (the shops' own CSP, which adds `media-src blob: mediastream:` and `worker-src 'self' blob:`), so every path gets exactly one policy; redirects add the trailing slash. `vite.config.js` sends the same headers in preview. `tests/unit/marketplace.test.js` checks them.
- Every shop links back to `/` (`.market-back` in the welcome card, `.market-link` in the store details). Bags stay per shop (`bm-bag-v2`, `brijman-bag-v1` for the salon, `taana-bag-v1`, `kanak-bag-v1`); the marketplace only reads them to show counts. The marketplace stores only `market-last-shop` and `market-filter`.
- Adding a shop: copy its Vite project into `shops/` (it must read `import.meta.env.BASE_URL` for its own files), add it to `shared/marketplace.js`, add its path to both `vercel.json` rules and the redirects, add the back links, and run the marketplace tests.

## Brijman eyewear shop

Walkable 3D eyewear showroom for the web. "Brijman Eyewear" and the whole catalogue are sample data. Vite + three.js site with a Hono API (one Vercel Function), deployed on Vercel. Plain JavaScript (ES modules), no UI framework, no TypeScript.

## Commands

- `npm ci`: install exact versions from package-lock.json
- `npm run dev`: site and API at http://localhost:5173 (the API is mounted by `server/vite-api-plugin.js`)
- `npm run build`: production build to `dist/`
- `npm run preview`: serves `dist/` and the API with the production security headers read from `vercel.json`
- `npm test` / `npm run test:watch`: Vitest (tests in `tests/`, no network)
- `npm run check`: format check, tests, build, then `scripts/check-bundle.mjs` (first load may grow at most 10 KB gzipped over 32,552 bytes); stops at the first failure
- `dev`, `build` and `preview` run `scripts/copy-mediapipe.mjs` first (copies the MediaPipe wasm to `public/vendor/mediapipe/<version>/wasm/`, gitignored, and checks the face model hash)
- `npm run smoke -- <baseUrl>`: post-deploy check of the site, API and headers
- `npm run test:mobile`: builds, serves the production build and runs the Playwright audit of the eyewear shop (`tests/mobile/audit.spec.js`, at `/eyewear/`) and the marketplace test (`tests/mobile/marketplace.spec.js`) on 16 device profiles; report in `reports/mobile-audit/index.html` (gitignored). Needs `npx playwright install chromium webkit firefox` once. `AUDIT_PHASE=before` writes a baseline
- `npm run format` / `npm run format:check`: Prettier (printWidth 120, single quotes, trailing commas)
- `npm run assets:check`: confirms every file listed in `assets-3d/catalogue.json` exists
- The developer machine runs Windows. npm scripts must be cross-platform: use Node scripts, not bash, `rm -rf` or `export`.

## Architecture

- `eyewear/index.html` holds the page shell: top bar, floor-plan card, section and tour cards, detail sheet, welcome card.
- Boot order in `src/main.js`: fonts and CSS → `await loadInitialData()` (`src/services/data-loader.js`: one `GET /api/v1/bootstrap`, or the bundled `data/*.json` in static mode or when the API fails) → import `src/ui/app.js` → lazy-load `src/scene/showroom.js` (three.js chunk).
- Business data lives in `data/*.json`: `store.json` (store, zones, tour, tourText), `catalogue.json`, `merchandising.json`, `lenses.json`, `eye-test.json`.
- Shared namespace `BM` in `src/core/bm.js`, also exposed as `window.BM`:
  - `src/data/catalogue.js`: `installData()` fills `BM.STORE`, `BM.ZONES`, `BM.TOUR`, `BM.TOUR_TEXT`, `BM.PRODUCTS` (41 frames, 7 contact lens or care items), `BM.byId`, `BM.MERCH`, `BM.LENS`, and wraps the pricing helpers (`priceOf`, `cfgSummary`, `needsRx`, `needsAdd`, `lensRules`, `defaultCfg`, `colorOf`)
  - `src/data/store-layout.js`: `BM.L` (floor plan in metres), `BM.OBS` (fixture footprints), `zoneById`, `zoneAt`
  - `src/data/frames.js`: `BM.ARCH` (from `shared/frame-archetypes.js`), `BM.SHAPES`, `BM.outline()`
- `shared/` runs in the browser and Node: `pricing.js` (prices and `cfgProblem`), `rules.js` (prescription, contact and address rules), `schemas.js` (zod, strict objects), `constants.js`, `bootstrap.js`, `frame-archetypes.js`. The browser loads `schemas.js` (zod) lazily.
- `src/services/`: `http.js` (same-origin `/api/v1`, 8 s timeout, `ApiError`, one GET retry; `DATA_SOURCE` from `VITE_DATA_SOURCE`), `cart-service.js`, `order-service.js`, `eye-test-service.js`.
- `src/ui/app.js` holds all interface code:
  - the views: product, browse, search, directory, bag (server quote), rx (prescription for a bag line), checkout, done, eye test, lens guide, info
  - the guided tour and the minimap
  - the bag in localStorage `bm-bag-v2` via `src/lib/bag-storage.js` (pid, ci, size, cfg, qty only; v1 migrated once) and settings in `bm-settings`; prescriptions in memory only (`S.rx`)
  - the product sheet size selector (S/M/L) and the `openTryOn()` hook, which dynamically imports `src/tryon/ui.js`
- `src/scene/showroom.js` builds the store procedurally, places products from `BM.MERCH`, and runs the walk planner (A*), floating labels and the 3D product viewer. It talks to the UI only through `BM` callbacks: `attach3D`, `onProductTap`, `onFeatureTap`, `onArrive`, `onZoneChange`, `onPose`, `onUserNav`, `fail3D`.
- API: `api/index.js` (Vercel entry) → `server/app.js` (Hono, `basePath('/api')`, routes under `/v1`). `server/routes/` → `server/services/` → `server/repositories/` (`DATA_SOURCE=static|http`) and `server/integrations/` (payments, notifications, crm: no-ops until configured). See `docs/api.md` and `docs/openapi.yaml`.
- Frame sizes: every frame has `sizes` and `defaultSize` in `data/catalogue.json` (rules in `shared/fit.js` `generateSizes`). Cart lines carry `sizeId` (required for frames); `priceOf(p, cfg, lens, sizeId)` adds an optional `priceDelta`.
- `src/three/frame-model.js`: frame geometry and materials shared by the shelves (archetype build, unchanged), the product viewer and the try-on (`frameGeometry(p, sizeId)` builds true size from mm, with front, temples, lenses and hinges).
- Virtual try-on (`src/tryon/`, lazy): `ui.js` (interface) → `engine.js` (MediaPipe `FaceLandmarker` 1.0.1, three.js render; API `start`, `setFrame`, `setNudge`, `snapshot`, `stop`, `on`) → `face-math.js` (Procrustes pose fit, iris-based face width, placement, occluder) and `one-euro.js`. Fit guide in `shared/fit.js`. See `docs/try-on.md`.
- Layout and touch: `src/ui/layout.js` (layout modes, `--bb-h`, `--mm-h`, `--vvh`, `--kb`), `src/ui/history.js` (Back-button layers for sheet views, tour, try-on, photo compare). The scene picks a quality tier (low, medium, high) and instances shelf frames per section.
- `src/lib/dom.js` has the DOM helpers `h`, `$`, `ic` and `money` (en-IN, ₹). `src/lib/drawings.js` has the SVG frame drawings, the size diagram and the canvas floor plan.
- `src/styles/main.css` holds the design tokens for light and dark themes and all styles. `src/styles/fonts.css` and `src/assets/fonts/` hold the self-hosted fonts.
- `assets-3d/` holds exported GLB models and PNG textures for 3D artists. The site does not load them, `.vercelignore` excludes them from deploys, and they must not be edited by hand.

## Invariants

- The 3D scene reads `BM.PRODUCTS`, `BM.MERCH`, `BM.L` and `BM.OBS` synchronously when it loads. `loadInitialData()` must fill `BM`, in the same shape, before `ui/app.js` and the scene are imported. `tests/unit/snapshot.test.js` guards the shape.
- Units:
  - 3D is in metres.
  - Frame sizes are `[lens, bridge, temple]` in mm.
  - Prices are whole rupees, including GST.
  - Dates and times are in IST (Asia/Kolkata).
- Product ids (`m01`, `w03`, `s05`, `k01`, `p02`, `c01`…) and colour indexes are stable keys. Saved bags and shelf placement depend on them.
- Keep the current design, copy and behaviour unless a task says otherwise. Every change must work at 390 px width and on desktop, in light and dark themes, with keyboard focus states and reduced motion respected.
- The browser makes no requests to other origins. The CSP in `vercel.json` is `default-src 'self'`. Adding an external origin means changing the CSP on purpose and saying so in the summary.
- The CSP in `vercel.json` allows `'wasm-unsafe-eval'` (try-on WebAssembly) and nothing else beyond `'self'`; `Permissions-Policy` allows `camera=(self)` only. MediaPipe is self-hosted under `/vendor/mediapipe/` (versioned paths, cached immutable); never load it from a CDN.
- No camera frame, landmark, face measurement or photo may leave the device, be logged, put in a URL or stored. Try-on analytics (`src/tryon/analytics.js`) allow only the listed events and `good|narrow|wide`.
- The try-on, MediaPipe and three.js must never be in the first load (`tests/unit/tryon-assets.test.js` and `npm run bundle:check`). The camera starts only after the shopper allows it and stops on close, `pagehide` and hidden pages.
- Layout modes (main.css and layout.js must agree): phone portrait ≤ 600 px wide (bottom bar, bottom sheet); phone landscape ≤ 500 px tall (no bottom bar, top-bar menu, side-panel sheet); tablet 601–1024 px; desktop. Safe-area insets pad the chrome; never use bare `100vh`. No fixed element may overlap another (the audit checks it).
- Touch rules: every control at least 44×44 px on `(pointer: coarse)`; inputs at least 16 px on touch; text at least 11 px; `:hover` only inside `@media (hover: hover) and (pointer: fine)`; no custom gesture within 16 px of the screen edge; every new panel adds a history layer (`pushLayer`/`dropLayer`) so Back closes it.
- 3D performance: low and medium tiers use simplified distant frames and capped textures; the high tier must stay pixel-identical on desktop. Keep draw calls under about 120 on phones (`BM.api.stats()`).
- Keep `build.assetsInlineLimit: 0` in `vite.config.js`. Inlined data: fonts break the `font-src 'self'` policy.
- three.js is pinned at 0.180.0, Vite at 8.x, and Node must be 22.12 or newer.
- Every new dependency is pinned to an exact version and must be justified. Prefer none.

## Security (top priority)

- Never read, print, echo, stage or commit `.env` files or other credentials. `.env.example` is the only exception. Refer to secrets by variable name only. `.claude/settings.json` denies reading them as well.
- Secrets live in Vercel environment variables, and locally in a gitignored `.env`. Read them only in server code (`api/`, `server/`).
- Never give a secret a `VITE_` prefix: Vite puts every `VITE_` variable into the public bundle.
- The server recomputes prices, totals and availability. Never trust these values from the client.
- Validate every API input against a schema. Limit request body size. Return generic error messages with no stack traces.
- Names, phone numbers, addresses and prescriptions are personal data under India's DPDP Act:
  - Collect the minimum.
  - Never log them.
  - Never put them in URLs or localStorage.
  - Do not persist them while the data source is static.
- If you find a secret in code, logs, git history or the built bundle, stop and flag it.
- Before finishing a task, run `npm audit` and search `dist/` for anything that looks like a key or token.

## Code style

- ES modules, small focused files, and JSDoc on exported functions. Run Prettier on every change.
- `shared/` code must run in both the browser and Node, so it must not use DOM or Node-only APIs.
- User-facing copy is plain, short and in the active voice. Format numbers the en-IN way (₹2,490).
- Error messages say what went wrong and how to fix it.

## Working style

- Work in large batches. Do not stop for confirmation on routine steps. Ask only before decisions that are irreversible or genuinely ambiguous.
- Write changes directly into this project. Work on a feature branch and commit at each milestone with a clear message. Never push without being asked.
- Record significant decisions in `docs/decisions.md` (date, decision, reason).
- A task is done when:
  - `npm run format:check`, the tests and `npm run build` all pass;
  - `npm run preview` shows no console errors or CSP violations at desktop and 390 px width;
  - the docs and this file reflect the changes;
  - you have given a short summary of what changed, how to run it, and what is left.
