# Cooling Cities, Warming Communities

Project site for a Universitas Indonesia study of climate resilience in Jakarta's urban parks. The page is a small
3D **park diorama** presented as a field notebook: a park cut out of the ground like a soil sample, surrounded by dense city blocks. Every section
of the site is a building in the park; scrolling flies the camera between them. A **Thermal** toggle recolours the
scene to show the idea behind the research (a green open space as a cool island among heat-absorbing fabric).

![Hero, day](screenshots/01-hero-day.png)

| | |
|---|---|
| ![Night](screenshots/02-hero-night.png) | ![Golden hour](screenshots/03-golden-hour.png) |
| ![Rain](screenshots/04-rain.png) | ![Thermal](screenshots/05-thermal.png) |

More in [`screenshots/`](screenshots): each chapter's building, the free-roam "Explore the park" mode, and mobile.

## What changed from the previous site

* A plain static page (`index.html` + `data/*.js`) became a React + three.js site. **Your content is unchanged**: the
  text of every section was carried over verbatim into `src/content/*.ts`.
* **No emoji or flag icons anywhere** (the old headings carried emoji, including the Funding heading). Funding is a
  plain typographic list. `npm run check:content` fails the build if emoji come back.
* The wall-newspaper section is called **Notice Board** (English), and it is the timber board in the park.
* Three team photos referenced by the old page were never in the repo (`photo-maria.jpg`, `photo-roddy.jpg`,
  `photo-cheryl.jpg`); those cards show initials until you add the files to `public/images/`.
* The 5 MB portrait was resized (about 30 kB now); the large figures were kept at full quality.

## Sections and buildings

| Section | Building | Section | Building |
|---|---|---|---|
| About | Park Pavilion (rotunda on the pond island) | Funding | Park Office (portico) |
| Outputs | Reading House (brick, slate) | News | Notice Board (timber kiosk) |
| Data | Sensor Station (dome, mast, Stevenson screen) | Team | Nursery Glasshouse (glazed, glows at night) |
| Related | Joglo Pavilion (tiered pantile roof) | | |

Addresses are shareable: `#read/data` scrolls to the Data section, `#city/team` opens the park with the glasshouse
selected.

## How the 3D works (all procedural, no model or texture files)

* **Kit** (`src/town/kit.ts`): bevelled boxes (radius `clamp(0.2 x thinnest side, 0.03, 0.12)`), columns, gable and
  hip roofs, arched windows, doors. Each building is one function with named dimensions (`buildings.ts`).
* **Surfaces are drawn, not textured** (`materials.ts`): brick (running bond 0.24 x 0.11 m), ashlar blocks, slate,
  pantile, copper seams, boards, foliage, paving, asphalt and a window-grid facade are shader functions of metres, so
  they are crisp at any zoom, tone-preserving, and fade by pixel footprint (`fwidth`) before they can shimmer. A cheap
  finite-difference bump gives relief.
* **Baking** (`bake.ts`): parts are merged by surface family into about 21 meshes (about 420k triangles) and the
  vertices carry contact shade (height above ground), eave shade (distance under the nearest overhang), a top-lit
  gradient, and per-pane night window light. No SSAO, no outline pass.
* **Rendering** (`scene.ts`): orthographic camera; MSAA half-float target with a composite for tone mapping, saturation
  and vignette; PCF-soft sun shadow refreshed every second frame and re-fitted to the view; Jakarta sun from the real
  clock (`sun.ts`) with lamps and windows turning on at dusk; rain as GPU streaks; pond water as a ripple shader.
* **Motion**: delta-time exponential easing (`1 - exp(-dt * 5.5)`), rate-limited yaw, triggered (not scrubbed) by a
  reading line at 42% of the viewport height (52% on phones) with a 200 ms settle.
* **Performance**: a frame-time governor steps a 5-level quality ladder (resolution, shadow size) from the 10th
  percentile frame interval, pauses when the tab is hidden or the stage is offscreen, and the 3D chunk is lazy so the
  page paints first (`scripts/check-pages.mjs` enforces that).
* **Design (field notebook)**: solid paper, no blur and no translucency. Pages are taped cards with binder holes and a
  margin rule; section labels are "plates" with rubber-stamp place links and handwritten marginalia (Caveat); the nav is a
  row of index tabs; the news card is a pinned sticky note; photos are polaroids. Night is dark kraft paper with light
  ink. Tokens are registered with `@property` so day and night fade. Fraunces, Inter, IBM Plex Mono and Caveat, all
  self-hosted.

## Editing content

Everything the reader sees lives in `src/content/`: `about.ts`, `outputs.ts`, `data-section.ts`, `related.ts`,
`funding.ts`, `news.ts`, `team.ts` (same shapes as the old `data/*.js`; types in `types.ts`). Add a news item by
adding an object at the top of `news.ts`. Run `npm run check:content` to catch mistakes.

## Develop, build, deploy

```bash
npm install
npm run dev            # http://127.0.0.1:5173
npm run check          # content + headless 3D town checks (bounds, budgets, sliver triangles)
npm run build:pages    # checks + production build + bundle check
npm run screenshots    # regenerate /screenshots (needs Python Playwright + Chromium; slow without a GPU)
```

Push to `main`; `.github/workflows/pages.yml` builds with the repository name as the base path and deploys to GitHub
Pages (Settings, Pages, Source: GitHub Actions).

URL parameters for demos and tests: `?hour=21` (fix the Jakarta clock), `?rain=1`, `?heat=1`, `?still=3`
(simulate N frames then freeze, used by the screenshot script).

## Notes

* The Thermal view is illustrative (an idea, not data). Do not read temperatures from it.
* The UI has no glass. An earlier glass-panel version is kept in `screenshots/glass-version/` for comparison.
* Technique credit: the approach (procedural town, baked contact shade, scroll-triggered orthographic camera, glass UI)
  follows what Liu's Gate demonstrates. No code, text, logo or artwork from that site is used here.
* Not included yet: a per-building "inspect" turntable and a guided tour in Explore mode.

MIT licensed (see `LICENSE`). Fonts are under the SIL OFL (Fontsource); icons from Heroicons (MIT), Simple Icons
(CC0) and Bootstrap Icons (MIT).
