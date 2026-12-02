# Only Bridges

Data tools and the Tenshi CMS builder for **Only Bridges** (https://onlybridges.tenshisystems.com): every bridge in the
U.S. National Bridge Inventory on a map and in a searchable directory, historic bridges highlighted, and 2,000 featured
bridges with their own pages.

## Pipeline
1. `python tools/nbi.py <2025HwyBridgesDelimitedAllStates.txt> <census national_county2020.txt>`
   (FHWA: https://www.fhwa.dot.gov/bridge/nbi/2025hwybronefiledel.zip; Census: codes2020/national_county2020.txt)
   → `data/site/nbi/<ST>.json`, `hist.json`, `summary.json` (+ `data/nbi_index.json`, not committed).
2. `python tools/wd_bridges.py` → `data/wd_bridges.json` (U.S. bridges on Wikidata).
3. `python tools/haer.py` → `data/haer.json`, `data/site/nbi/haer.json` (HAER/HABS bridge surveys, Library of Congress).
4. `python tools/build_records.py` → `data/cms/bridges.json`, `data/cms/counts.json`, `data/site/nbi/featured.json`
   (picks 2,000 bridges, matches them to the NBI, Commons credits, Wikipedia intros).
5. Commit, push, then in a tab signed in to cms.tenshisystems.com:
   `window.OB = { siteId: <id>, raw: "https://raw.githubusercontent.com/<repo>/<commit>/", deploy: true }; eval(await (await fetch(OB.raw + "tools/cms-build.js")).text())`

Front-end: `cms/bridges.js` + `cms/bridges.css` (appended to the Atlas template's site.js/style.css): `.ob-map`, `.ob-dir`, `.ob-record`.
