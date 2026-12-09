# Nyati Elenor · 3D Virtual Tour (React + React Three Fiber + Node.js)

The complete code of the Elenor tour, as **one codebase and one website build** for phones, tablets, laptops and desktop PCs. It replaces the separate phone file, desktop file and web folder: the site detects the device and loads the right picture sizes and graphics level itself.

- **`frontend/`** is the tour in **React 19** + **React Three Fiber 9** (three.js 0.182), built with **Vite**. The 3D view is an R3F `<Canvas>`; the header, time-of-day and quality controls, captions, view chips, the residence explorer, the booking form and the plan viewer are React components.
- **`backend/`** is **Node.js + Express**. It handles private-tour requests, live unit availability and the sales team's admin pages, and it serves the built tour.

The tour runs on phones, tablets and laptops from one codebase.

```
elenor-react/
├── frontend/
│   ├── index.html                 page shell: poster preload, config.js, root
│   ├── vite.config.js             build + dev proxy to the backend
│   ├── vite-plugin-elenor-engine.js   bundles the 3D engine into one ES module
│   ├── public/                    tour media (assets/v11: textures, skies, plans, renders), posters, icons,
│   │                              manifest, service worker, config.js (static-host fallback)
│   └── src/
│       ├── main.jsx, App.jsx      React entry and page layout
│       ├── components/            TourCanvas (the React Three Fiber canvas), Header, Tools, QualityMenu, Caption, ViewChips, UnitRail, SelCard,
│       │   │                      Hint, NoGL, BookingModal, MediaModal
│       │   └── residences/        ResPanel (master plan → floors → floor plan → residence), ResBar,
│       │                          FloorRail, UnitCard, Crumbs
│       ├── tour/bridge.js         engine ↔ React: uiNotify() / useTour()
│       ├── tour/shell.js          logo, phone, booking endpoint, booking without the engine
│       ├── styles/tour.css        all responsive styles (phone portrait/landscape, tablet, laptop, 4K)
│       └── engine/
│           ├── legacy/            WebGL2 renderer, scenes, flats, context, data (unchanged, tuned)
│           ├── core/              camera, streaming, frame loop, residence logic (state only, no DOM writing)
│           └── assets.json        manifest of every media file
├── backend/
│   ├── src/  server.js, app.js (routes), config.js, db.js (SQLite), enquiries.js, inventory.js,
│   │         notify.js (email + webhook), admin.js (sales pages), security.js, csv.js, manage.js (CLI)
│   ├── test/backend.test.js       22 tests (node:test)
│   ├── tools/units.js             regenerates src/units.json from the tour inventory
│   ├── deploy/                    Caddyfile, systemd unit, crontab
│   └── .env.example               every setting, documented
└── Dockerfile                     one image: builds the tour, runs the backend
```

## Requirements

Node.js 20 or newer (22 LTS recommended). Nothing else is needed: SQLite is embedded (better-sqlite3).

## Run it on your computer

```sh
# 1 · backend
cd backend
npm install
cp .env.example .env
npm run -s manage -- secret              # paste into SECRET_KEY
npm run -s manage -- hash-password       # paste into ADMIN_PASSWORD_HASH
#   in .env for a local test: COOKIE_SECURE=0, ELENOR_DB=data/elenor.db, and empty the SMTP_/WEBHOOK_ lines
npm start                                # http://127.0.0.1:8790

# 2 · frontend (second terminal)
cd frontend
npm install
npm run dev                              # http://localhost:5173  (/api, /config.js and /admin are proxied to the backend)
```

To check the production build: run `npm run build` in `frontend/`, then `npm start` in `backend/`. Open http://127.0.0.1:8790 for the tour and http://127.0.0.1:8790/admin for the sales pages.

## Put it online

**One server (recommended).**
1. Run `npm run build` in `frontend/`.
2. Run the backend with `TRUST_PROXY=1` behind Caddy (`backend/deploy/Caddyfile` sets up HTTPS automatically) or nginx.
3. The backend serves the tour, `/config.js` (which points the tour at its own API), `/api/*` and `/admin`.

Use `deploy/elenor-backend.service` for systemd and add `deploy/crontab.txt` to retry deliveries and purge old requests. Or use Docker:

```sh
docker build -t elenor-tour .
docker run -d --name elenor --restart unless-stopped -p 127.0.0.1:8790:8790 --env-file backend/.env -v elenor-data:/data elenor-tour
```

**Tour on a static host / CDN (Netlify, Vercel, Cloudflare Pages, S3).**
1. Upload `frontend/dist/`.
2. Edit `dist/config.js` to point at the backend's address, for example `{ booking: 'https://api.example.com/api/enquiries', inventory: 'https://api.example.com/api/inventory' }`.
3. Set `CORS_ORIGINS` on the backend to the tour's address.

If `config.js` is left empty, the form says plainly that nothing was sent and gives the sales number. Every unit then shows "Availability on request".

Serve `assets/v11/*` and `app/*` with `Cache-Control: public, max-age=31536000, immutable`. Serve `index.html`, `config.js` and `sw.js` with `no-cache`. The backend already does this.

## How React Three Fiber, React and the 3D engine work together

- **React Three Fiber owns the 3D view.** `src/components/TourCanvas.jsx` is an R3F `<Canvas>`. It creates the WebGL2 context (a three.js `WebGLRenderer`), the canvas and the frame loop.
- **The Elenor engine draws inside that canvas.** It draws through R3F's context with its own shaders: towers, residences, sky, clouds, shadows, ambient occlusion, bloom and temporal anti-aliasing. That is why the tour looks exactly as before (the exterior view compares pixel for pixel).
- **The engine runs in R3F's loop.** It is driven by a `useFrame` subscriber with priority 1, which tells R3F not to draw its own three.js scene over it.
- **The engine sets the resolution.** Each frame it sizes the drawing buffer from the device's pixel ratio, the quality profile and an adaptive ladder, so phones render lighter and desktops sharper. R3F is given `dpr={1}`.
- **R3F loads separately.** R3F and three.js are a separate chunk, preloaded with the page, so the header, poster and loader appear before it arrives.
- **If WebGL 2 isn't available,** an error boundary shows the "needs WebGL 2" notice. The booking form keeps working.

The engine keeps progressive texture streaming, adaptive quality and a memory guard for 3–4 GB phones. Rebuilding the buildings as three.js meshes and materials would change their look, so its shaders were kept.

- **The engine holds state.** It keeps the tour's state in plain objects: `S` (mode, view, room, time of day), `RES` (tower/floor/unit selection), `INV` (brochure inventory + live availability), `QUAL`, `BOOK`, `MEDIA` and `RV`.
- **The engine tells React when to redraw.** When something visible changes, the engine calls `uiNotify()`. Components that call `useTour()` then render again from that state (`src/tour/bridge.js`). React renders only on interactions: a tap, a hover over a residence, a new stop.
- **React calls engine actions.** Components call actions on the engine API, for example `T.setTod('night')`, `T.resFloor(12)`, `T.resEnter3D('A-12-04')`, `T.openBooking({ date: true })` or `T.setQuality('low')`. The full list is in `vite-plugin-elenor-engine.js` (`API`).
- **The engine still places a few elements itself.** Elements that move every frame are rendered once by React and then positioned by the engine: the canvas, cross-fade, hotspots, tower tags, tooltip, progress bar, loader and the residence card's position.
- **Where to make changes.** Change wording, layout and forms in `src/components`. Change camera moves, streaming and rendering in `src/engine`. Styles are in `src/styles/tour.css`, with the phone and tablet rules at the end.

**Debugging.** Open the tour with `?debug=1` and every engine name is available in the browser console (`S`, `RES`, `goView(0)` …). This also applies automatically under browser automation. Other URL options:
- `?perf=low|mid|high` sets the graphics profile.
- `?stats=1` shows live frame times.
- `?tod=day` sets the opening time of day.
- `?inventory=sample` shows labelled demo availability.

## Why it opens smoothly on phones, tablets and laptops

- **The page appears at once.** It is under 1 KB with a poster image. Styles and React (≈ 97 KB gzipped) draw the header and loader immediately.
- **The 3D starts small and sharpens in the background.** React Three Fiber with three.js (≈ 244 KB gzipped) and the engine (≈ 215 KB gzipped) download in parallel. The live 3D view starts after about 1.5 MB (512 px materials + a 2K sky). Detail then streams in: phones stop at 1K materials, tablets at 2K, desktops go to 4K materials and 8K skies.
- **Graphics adapt to the device.** The quality is detected from the device's graphics chip and adapts automatically: if frames are slow, the profile steps down, and it climbs back when there is headroom. Phones get lighter geometry, smaller canvases and fewer effects.
- **React never renders on a frame**, so the 3D view keeps the whole frame budget. A service worker caches the media and code, so repeat visits open at once, including offline.
- **Layouts change with the screen:**
  - Upright phones get bottom sheets.
  - Phones on their side get docked cards.
  - Tablets get floating panels.
  - Laptops get side panels.
  - 4K screens get scaled-up controls.

## Backend API

| Method & path | What it does |
|---|---|
| `POST /api/enquiries` | A private-tour request from the form → `201 {"ok":true,"reference":"ELN-261124-K7QF"}`. Validated, stored, then emailed and/or posted to a webhook. Includes duplicate detection, bot screening and throttling. |
| `GET /api/inventory` | `{"project":"elenor","updated":…,"units":{"A-12-04":{"status":"available","price":32500000}}}`. Only units the sales team has set; ETag + short cache. |
| `PUT /api/inventory` | The same feed written by another system (`Authorization: Bearer INVENTORY_API_KEY`). All-or-nothing validation. |
| `GET /api/health` | Liveness and delivery backlog. |
| `GET /config.js` | The tour's service addresses (same origin). |
| `/admin` | Sales pages (signed in): enquiry list with follow-up status, notes, CSV export and erase; availability grid; CSV import/export; change log. |

Maintenance: `npm run manage -- deliver | purge | status | import-inventory FILE.csv | export-inventory | secret | hash-password`.

The password-hash format is the same as the earlier Python backend's, so an existing `ADMIN_PASSWORD_HASH` keeps working. The database schema is also the same, so an existing `elenor.db` can be reused.

## Tests

- `cd backend && npm test` runs 22 tests: enquiries, validation, duplicates, bots, throttling, CORS, email and webhook delivery with retry, inventory API, admin sign-in, CSRF, CSV import/export, static caching, and path traversal.
- The frontend was checked in Chrome and WebKit on phone, tablet and laptop sizes with the tour's Playwright tools: functional flows, layout audit and performance. These ran on software rendering, not on real devices.

## What is not included

- **Live data is not connected.** Prices and availability come only from the sales team (admin page, CSV or API); nothing is invented. Until the backend is connected, the tour shows "Availability on request".
- **Notifications need settings.** Email and webhook delivery need the SMTP / webhook settings in `.env`.
- **Map attribution.** Surroundings use © OpenStreetMap contributors (ODbL). Trees are Poly Haven models (CC0).
#   E l e n o r _ 3 D _ m o d e l  
 