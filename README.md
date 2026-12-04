# Only Bridges

Data tools and the Tenshi CMS installers for **Only Bridges** (https://onlybridges.tenshisystems.com, CMS site 96):
every bridge in the U.S. National Bridge Inventory on a map and in a searchable directory with the historic ones
highlighted, 2,000 featured American bridges, and a world catalogue of 64,991 bridges in 184 other countries with
2,000 world bridge pages.

## Pipeline
1. `python tools/nbi.py <2025HwyBridgesDelimitedAllStates.txt> <census national_county2020.txt>`
   (FHWA: https://www.fhwa.dot.gov/bridge/nbi/2025hwybronefiledel.zip; Census: codes2020/national_county2020.txt)
   → `data/site/nbi/<ST>.json`, `hist.json`, `summary.json` (+ `data/nbi_index.json`, not committed).
2. `python tools/wd_bridges.py` → `data/wd_bridges.json` (U.S. bridges on Wikidata).
3. `python tools/haer.py` → `data/haer.json`, `data/site/nbi/haer.json` (HAER/HABS bridge surveys, Library of Congress).
3b. `python tools/drawings.py` → `data/site/nbi/drawings.json`: blueprints and measured drawings (HAER sheets at the Library of
   Congress for every survey, plus Wikidata plan/section/schematic files on Commons), tied to NBI records and Wikidata ids.
   One LoC request every 3 s (about 2.5 hours the first time; cached in `data/.drawings-cache`, so reruns are quick).
3c. `python tools/link_nbi.py` (no network, after haer.py, build_records.py and build_world.py) → NBI condition for every featured page and matched U.S. Wikidata bridge, photos, and every HABS/HAER survey with drawings or photos tied to its bridge: `nbi/featured.json` (+condition, rating, photo), `nbi/links.json`, `nbi/blueprints.json`. These drive the condition badge on every result, the Blueprints page (blueprints.html) and the photo galleries (Commons pictures fetched live). The drawings panel falls back to them while `nbi/drawings.json` isn't on the site.
3c. `python tools/conditions.py` → `data/site/nbi/condition.json` (no network; rerun after step 4): the featured bridges'
   inspection ratings, for their condition card.
4. `python tools/build_records.py` → `data/cms/bridges.json`, `counts.json`, `data/site/nbi/featured.json`.
5. `python tools/wd_world.py` → `data/world/raw.json`; `python tools/build_world.py` → `data/site/world/*`, `data/cms/world.json`.
6. Commit and push, then in the browser console of a tab signed in to https://cms.tenshisystems.com:
   - U.S. site and pages: `window.OB = { siteId: 96, raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", skipData: true, deploy: true }; eval(await (await fetch(OB.raw + "tools/cms-build.js")).text())`
     (drop `skipData` to re-upload the 99 MB of NBI files; `refresh: true` rewrites entries and pages)
   - The world: `window.OW = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OW.raw + "tools/cms-world.js")).text())`
   - The logo: `window.OBL = { raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OBL.raw + "tools/cms_logo.js")).text())`
   - World-first wording (homepage, About, U.S. page titles, menu, footer, profile): `window.OWF = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OWF.raw + "tools/cms-world-first.js")).text())`. Run it after cms-build.js or cms-world.js, which still write the older U.S.-first homepage sections and menu.
   - The history page (history.html): `python tools/build_history.py` (the story is in that file; pictures from Wikidata/Commons, credited), then `window.OHI = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OHI.raw + "tools/cms-history.js")).text())`. The CMS strips `<svg>`, `<header>` and `<nav>` from page HTML, so the drawings live in cms/bridges.js (ART).
   - OpenStreetMap bridges: `pip install shapely`, put Natural Earth's ne_10m_admin_0_countries.geojson in data/osm/.cache/, `python tools/osm_bridges.py` (QLever's OSM planet endpoint, cached; `--offline` rebuilds from the cache) → data/site/osm/ (201,841 named bridges, ODbL: keep the credit), then `window.OSMI = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OSMI.raw + "tools/cms-osm.js")).text())` and rerun cms-world-first.js for the counts. The CMS footer copyright allows 200 characters.
   - Live at the bridge and webcams: `python tools/webcams.py` (Caltrans, NYC DOT, Wikidata P4238, OpenStreetMap webcam tags; keyless; rerun now and then) → data/site/live/webcams.json, then `window.OLV = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OLV.raw + "tools/cms-live.js")).text())`. Weather (Open-Meteo), U.S. river gauges (USGS) and modelled river flow (Open-Meteo/GloFAS) are fetched live by the page.
   - The homepage feature "The bridges we cross": edit the text in `tools/build_essay.py`, run it (data/cms/home_essay.html), then rerun cms-world-first.js, which places it after the world map. The homepage card photos: `tools/home_photos.py`, uploaded by cms-media.js.
   - A feature on each main page (world map, search, famous world bridges, U.S. map, U.S. directory, famous American bridges, historic, blueprints, webcams): edit the text in `tools/build_page_essays.py`, run it (data/cms/essays/), then `window.OES = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OES.raw + "tools/cms-essays.js")).text())`. cms-osm.js, cms-world.js, cms-media.js and cms-live.js keep a page's feature when they rewrite it.
   - Graffiti and star ratings on every bridge page: server in `tools/wall-worker/` (Cloudflare Worker + D1, see its README for deploying and moderating); page side in bridges.js wall(); installer `tools/cms-wall.js` (graffiti.html, footer link, the Worker in the CSP).
   - Condition badges, blueprints and galleries: `window.OM = { siteId: 96, raw: "…/<commit>/", deploy: true }; eval(await (await fetch(OM.raw + "tools/cms-media.js")).text())`
   All three are safe to run again: they upload only missing pictures and create only missing entries.

## Front-end
`cms/bridges.css` and `cms/bridges.js` + `cms/world.js` are appended to the Atlas template's style.css and site.js
(all three installers write them the same way, so none reverts another): `.ob-map`, `.ob-dir`, `.ob-record` (U.S.),
`.ob-wmap`, `.ob-wdir`, `.ob-wrecord` (world), and the header logo's 2x srcset.

## Blueprints and drawings
Every bridge page (featured pages, NBI records `bridge.html?id=`, world records `world-bridge.html?q=`) shows a
"Blueprints and drawings" panel under the bridge's photo (under the introduction on NBI records, which have no photo):
thumbnails of the HAER measured drawing sheets linking to the full-size sheets at the Library of Congress, and Commons
drawings linked from Wikidata. Surveys matched only by site, not by the bridge's own road name, say the bridge shown may be
an earlier one. Bridges with nothing on file say so, name who holds the construction plans (the NBI owner) and link searches.

## Condition review
A colour-coded card near the top of every bridge page (under the photo, or under the introduction on NBI records): the overall
rating (Good / Fair / Poor, the lowest of deck, superstructure, substructure and culvert), a bar for each part out of 9, a
plain-language summary naming the weakest part, age and traffic, and the inspection date (flagged when it is more than 24
months older than the newest inspection in the inventory). Bridges outside the NBI and world bridges say that no public
inspection is published. It summarises FHWA data and says it is not an engineering assessment.

## Logo
White "ONLY BRIDGES" wordmark beside a cable-stayed bridge badge, for the dark header (`#1E2430`, white on it is 15.55:1).
Files in `img/brand/`; the tab icon is `img/brand/favicon.svg` (the badge).

## How To guides (branch home-bridge-guides)
Eight build-a-bridge-at-home guides plus an index, linked from a "How To" menu item with a dropdown (John's own guide,
how-to-build-a-bridge.html, is listed first; it is installed separately).
- Text: `data/guides/<slug>.md`, one file per guide (Content Bot's copy where it exists). To swap the copy, replace the file and rerun
  `python tools/build_guides.py`. Each `> 📷 Photo: …` line is a picture spot, filled in order by `tools/guides/specs.py`;
  `<!-- PARTS LIST … -->` is where the store parts list goes.
- Parts: `data/guides/products.json` (store product pages and prices, checked 3 December 2026; unverifiable items have no link).
- Pictures: Wikimedia Commons photos (`python tools/guides/fetch_photos.py <slug>` → `img/guides/<slug>/*.webp`, credits in
  `data/guides/photos/<slug>.json`) and SVG illustrations from `tools/guides/svg.py`.
- Build: `python tools/build_guides.py` → `data/cms/guides/*.json`. Preview: `python tools/guides/preview.py <dir>`.
- Install (do not publish unless you set `deploy: true`):
  `window.OBGS = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", pages: ["how-to","how-to-lego-arch-bridge","how-to-leonardo-da-vinci-bridge","how-to-backyard-garden-footbridge"] }; eval(await (await fetch(OBGS.raw + "tools/cms_guides.js")).text())`
  Flags: `deploy` (default false, does not publish), `pages` (optional list of slugs; omit it to rewrite every How To page).
  Pages: how-to.html and how-to-<guide>.html (flat addresses). John's guide (how-to-build-a-bridge.html, from tools/cms-guide.js)
  is first in the How To dropdown and on the index and is never edited here. A rerun does not change header links or the logo
  when the five-item nav (Home, About, Bridges, How To, Contact; tools/cms-nav-five.js) is in place. The CSS (classes `.obgs-*`)
  and dropdown live between `/* OBGS-START */` markers in the template's current style.css and site.js, so John's `.obg` CSS
  and footer link are kept; a `/* GM-START */` … `/* GM-END */` block (guide column / logo aspect) is kept and moved to the
  end of style.css. Run cms_guides.js after tools/cms-guide.js (which rebuilds those files from Atlas + bridges.*).
  Progress: `GUIDES_LOG`, `GUIDES_DONE`.
