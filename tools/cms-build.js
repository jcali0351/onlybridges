/* Only Bridges → Tenshi CMS. Run in a tab signed in to the CMS (cms.tenshisystems.com):
     window.OB = { raw: "https://raw.githubusercontent.com/jcali0351/onlybridges/<commit>/", deploy: true };   // add siteId once the site exists
     eval(await (await fetch(OB.raw + "tools/cms-build.js")).text())
   Progress: window.OB_LOG, window.OB_DONE. Safe to run again: it uploads only missing pictures and creates only missing
   entries; pages someone has edited in the CMS keep their text (refresh: true rewrites entries and pages from the data).
   Blueprints panel: also uploads nbi/drawings.json (tools/drawings.py) and allows tile.loc.gov pictures.
   Options: thumb (Commons thumbnail width, 960), dataOnly (template files only), skipData (template without the 99 MB of NBI files), pagesOnly. */
(async () => {
  const O = Object.assign({ deploy: true, refresh: false, leadFrom: 72 }, window.OB || {});
  const LOG = (window.OB_LOG = []); window.OB_DONE = false;
  const say = (m) => { LOG.push(m); console.log("[OB]", m); };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  async function api(method, url, body, form) {
    for (let i = 0; i < 5; i++) {
      const r = await fetch(url, { method, headers: form ? { "X-Tenshi": "1" } : { "X-Tenshi": "1", "Content-Type": "application/json" }, body: form || (body ? JSON.stringify(body) : undefined) });
      const t = await r.text();
      if (r.ok) { try { return t ? JSON.parse(t) : {}; } catch (e) { return t; } }
      if (r.status === 429 || r.status >= 500) { await sleep(2500 * (i + 1)); continue; }
      throw new Error(method + " " + url + " " + r.status + " " + t.slice(0, 300));
    }
    throw new Error(method + " " + url + " failed");
  }
  const pool = async (items, n, fn) => { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; try { await fn(items[k]); } catch (e) { say("error: " + e.message); } } })); };
  const raw = async (p) => { for (let i = 0; i < 4; i++) { const r = await fetch(O.raw + p, { cache: "no-store" }); if (r.ok) return r; if (r.status !== 429 && r.status < 500) throw new Error(p + " " + r.status); await sleep(3000 * (i + 1)); } throw new Error(p + " failed"); };
  const nb = (type, data) => ({ id: Math.random().toString(16).slice(2, 10), type, data });
  const fmt = (n) => Number(n).toLocaleString("en-US");
  const STATES = ["AL","AK","AZ","AR","CA","CO","CT","DE","DC","FL","GA","HI","ID","IL","IN","IA","KS","KY","LA","ME","MD","MA","MI","MN","MS","MO","MT","NE","NV","NH","NJ","NM","NY","NC","ND","OH","OK","OR","PA","RI","SC","SD","TN","TX","UT","VT","VA","WA","WV","WI","WY","PR","VI"];

  // 1. the template: a copy of Atlas with the bridges' styles and script, Leaflet and the NBI data
  const TPL = "only-bridges";
  const put = (path, text) => api("PUT", "/api/templates/" + TPL + "/file", { path, text });
  if (!(await (await fetch("/templates")).text()).includes('/templates/' + TPL + '"')) say("template " + (await api("POST", "/api/templates", { name: "Only Bridges", from: "atlas" })).id);
  const atlasCss = await (await fetch("/t/atlas/style.css")).text(), atlasJs = await (await fetch("/t/atlas/site.js")).text();
  // Other sessions keep features in the template as labelled blocks (/* NAME-START */ ... /* NAME-END */) after our code:
  // the How To guides, the dropdown menu. Carry them over untouched, then put our own header block (OBHDR, from
  // cms/header.css and cms/header.js) last, so a rebuild never wipes anyone's work.
  const withBlocks = async (tplName, path, base) => {
    const live = await (await fetch("/t/" + tplName + "/" + path, { cache: "no-store" })).text();
    const blocks = [...live.matchAll(/\/\* ([A-Z]{2,8})-START \*\/[\s\S]*?\/\* \1-END \*\//g)].filter((m) => m[1] !== "OBHDR").map((m) => m[0]);
    let own = "";
    try { const r = await fetch(O.raw + "cms/header." + (path === "style.css" ? "css" : "js"), { cache: "no-store" }); if (r.ok) own = "/* OBHDR-START */\n" + (await r.text()) + "\n/* OBHDR-END */"; } catch (e) {}
    return [base].concat(blocks, own ? [own] : []).join("\n") + "\n";
  };
  await put("style.css", await withBlocks(TPL, "style.css", atlasCss + "\n" + await (await raw("cms/bridges.css")).text()));
  await put("site.js", await withBlocks(TPL, "site.js", atlasJs + "\n" + await (await raw("cms/bridges.js")).text() + "\n" + await (await raw("cms/world.js")).text()));
  await put("favicon.svg", await (await raw("img/brand/favicon.svg")).text());   // the logo badge (tools/cms_logo.js links it in the layout)
  for (const f of ["leaflet.js", "leaflet.css"]) {
    const r = await fetch("https://unpkg.com/leaflet@1.9.4/dist/" + f); if (!r.ok) throw new Error("leaflet " + f + " " + r.status);
    await put("vendor/" + f, "/* Leaflet 1.9.4, BSD-2-Clause, https://leafletjs.com */\n" + await r.text());
  }
  if (!O.skipData) {
    const files = ["summary", "hist", "featured", "haer"].concat(STATES).map((s) => "nbi/" + s + ".json");
    await pool(files, 3, async (f) => { const t = await (await raw("data/site/" + f)).text(); await put(f, t); });
    say("template data: " + files.length + " files");
  }
  // blueprints and drawings (tools/drawings.py) and the featured bridges' condition (tools/conditions.py): small, so they go up even with skipData
  for (const f of ["drawings", "condition"]) {
    try { await put("nbi/" + f + ".json", await (await raw("data/site/nbi/" + f + ".json")).text()); say(f + " uploaded"); }
    catch (e) { say(f + ": " + e.message + " (run tools/" + (f === "drawings" ? "drawings" : "conditions") + ".py and commit data/site/nbi/" + f + ".json)"); }
  }
  await api("PATCH", "/api/templates/" + TPL, { name: "Only Bridges", description: "Girder steel, river blue and rivet rust, for Only Bridges. Copied from Atlas." }).catch(() => {});
  say("template ready");
  if (O.dataOnly) { window.OB_DONE = true; return; }

  // 2. the site
  let sid = O.siteId, created = false;
  if (!sid) { created = true;
    const r = await api("POST", "/api/sites", { name: "Only Bridges", template: TPL, subdomain: "onlybridges", description: "Every bridge in the United States, with the historic ones highlighted." });
    sid = r.site.id; say("created site " + sid);
  }
  window.OB_SITE = sid;
  const theme = (h) => ({ template: TPL, theme: { colors: { primary: "#1F2A36", accent: "#C2552B", surface: "#F5F3EE", ink: "#1B1F24" }, fonts: { heading: h, body: "inter" }, radius: 4, style: "bold" } });
  await api("POST", "/api/sites/" + sid + "/settings", theme("oswald"));
  const sec = await api("GET", "/api/sites/" + sid + "/security"); const st = sec.settings || sec;
  await api("PUT", "/api/sites/" + sid + "/security", { extra_hosts: [...new Set((st.extra_hosts || []).concat(["tile.openstreetmap.org", "upload.wikimedia.org", "commons.wikimedia.org", "en.wikipedia.org", "tile.loc.gov"]))], report_only: !!st.report_only });
  if (O.leadFrom) {
    try { const le = await api("GET", "/api/sites/" + O.leadFrom + "/lead-email"); if (le.settings) await api("PUT", "/api/sites/" + sid + "/lead-email", le.settings); }
    catch (e) { say("lead email: " + e.message); }
  }
  say("theme, security, lead email set");

  // 3. the Bridges collection (the featured bridges: one page each)
  const C = await (await raw("data/cms/counts.json")).json();
  const FIELDS = [
    { name: "picture", label: "Picture", type: "media" },
    { name: "summary", label: "Overview", type: "textarea", show: false },
    { name: "state", label: "State", type: "text", filter: true, show: true },
    { name: "place", label: "County", type: "text", show: true },
    { name: "year", label: "Year built", type: "text", show: true },
    { name: "era", label: "Era", type: "select", options: ["Before 1900", "1900–1929", "1930–1959", "1960–1989", "1990 and later", "Unknown"], filter: true, show: false },
    { name: "type", label: "Type", type: "select", options: ["Beam or girder bridge", "Truss bridge", "Arch bridge", "Suspension bridge", "Cable-stayed bridge", "Movable bridge", "Covered bridge", "Culvert", "Other bridge"], filter: true, show: true },
    { name: "material", label: "Material", type: "text", show: false },
    { name: "historic", label: "Historic status", type: "select", options: ["National Historic Landmark", "Listed on the National Register", "Eligible for the National Register", "Possibly eligible", "Not listed"], filter: true, show: true },
    { name: "length", label: "Length", type: "text", show: false },
    { name: "crosses", label: "Crosses", type: "text", show: false },
    { name: "lat", label: "Latitude", type: "text", show: false },
    { name: "lon", label: "Longitude", type: "text", show: false },
    { name: "nbi", label: "NBI structure", type: "text", show: false },
    { name: "about", label: "About the bridge", type: "rich", show: false },
    { name: "record", label: "Inspection record", type: "rich", show: false },
    { name: "photo_credit", label: "Picture credit", type: "rich", show: false },
    { name: "sources", label: "Sources", type: "rich", show: false } ];
  const ctHtml = await (await fetch("/sites/" + sid + "/content", { cache: "no-store" })).text();
  const m = ctHtml.match(new RegExp("/sites/" + sid + "/content/(\\d+)\"><b>Bridges</b>"));
  const body = { name: "Bridges", singular: "Bridge", slug: "bridges", detail_pages: true, fields: FIELDS };
  const saved = m ? await api("PUT", "/api/content-types/" + m[1], body) : await api("POST", "/api/sites/" + sid + "/content-types", body);
  const tid = saved.id || +m[1];
  say("Bridges collection " + tid);
  const media = {};
  for (const x of ((await api("GET", "/api/sites/" + sid + "/media")).items || [])) if (x.title) media[x.title] = x.id;
  if (!O.pagesOnly) {
    const list = await (await raw("data/cms/bridges.json")).json();
    const up = list.filter((e) => e.photo && !media[e.photo.title]);
    let done = 0;
    await pool(up, 3, async (e) => {
      let blob = null;
      for (let i = 0; i < 5 && !blob; i++) { const r = await fetch(e.photo.url.replace(/\/1280px-/, "/" + (O.thumb || 960) + "px-")); if (r.ok) blob = await r.blob(); else if (r.status === 404) break; else await sleep(4000 * (i + 1)); }
      if (!blob) { say("picture not fetched " + e.photo.file); return; }
      const ext = (blob.type.split("/")[1] || "jpg").replace("jpeg", "jpg");
      const fd = new FormData(); fd.append("files", new File([blob], e.photo.title + "." + ext, { type: blob.type || "image/jpeg" }));
      const res = await api("POST", "/api/sites/" + sid + "/media", null, fd);
      if (!res.items || !res.items[0]) { say("picture refused " + e.photo.title); return; }
      media[e.photo.title] = res.items[0].id;
      await api("PATCH", "/api/media/" + media[e.photo.title], { title: e.photo.title, alt: e.photo.alt.slice(0, 480), caption: e.photo.caption.slice(0, 480), category: "Wikimedia Commons", tags: "bridges" });
      if (++done % 100 === 0) say("pictures " + done + " / " + up.length);
    });
    const doc = new DOMParser().parseFromString(await (await fetch("/sites/" + sid + "/content/" + tid, { cache: "no-store" })).text(), "text/html");
    const have = {}; for (const e of (JSON.parse((doc.querySelector("#en-data") || {}).textContent || "{}").entries || [])) have[e.slug] = e.id;
    let n = 0, u = 0;
    await pool(list, 4, async (e) => {
      const data = Object.assign({ picture: e.photo ? String(media[e.photo.title] || "") : "" }, e.data);
      const b = { title: e.title, slug: e.slug, data, status: "published" };
      if (!have[e.slug]) { await api("POST", "/api/content-types/" + tid + "/entries", b); n++; if (n % 200 === 0) say("entries " + n); }
      else if (O.refresh) { await api("PUT", "/api/entries/" + have[e.slug], b); u++; }
    });
    say("bridges: " + list.length + " (" + up.length + " pictures uploaded, " + n + " new" + (u ? ", " + u + " refreshed" : "") + ")");
  }

  // 4. pages (a page someone already edited in the CMS keeps its text unless refresh is set)
  const P = {};
  (await (await fetch("/sites/" + sid + "/pages", { cache: "no-store" })).text()).replace(/data-id="(\d+)"[\s\S]*?<small>\/([a-z0-9-]*?)(?:\.html)? ·/g, (_, id, s) => { P[s || "index"] = +id; return ""; });
  const fresh = new Set(created || O.starter ? Object.keys(P) : []);
  const order = [];
  async function page(slug, title, blocks, opts) {
    let id = P[slug], isNew = !id;
    if (!id) { id = (await api("POST", "/api/sites/" + sid + "/pages", { title, slug })).id; P[slug] = id; }
    if (isNew || fresh.has(slug) || O.refresh) await api("PATCH", "/api/pages/" + id, Object.assign({ title, blocks, in_menu: false }, opts || {}));
    order.push(id);
  }
  const coll = (extra) => nb("collection", Object.assign({ type_id: tid, layout: "cards", columns: "3", sort: "title", limit: 0, filters: true, search: true }, extra || {}));
  const hero = media["bridge-golden-gate-bridge"] || media["bridge-brooklyn-bridge"] || "";
  const H = C.listed + C.eligible + C.possibly;
  const stats = '<div class="ob-stats">' + [["directory", C.nbi, "bridges in the National Bridge Inventory", ""], ["map?hist=any", H, "historic bridges (listed, eligible or possibly eligible)", "h"],
    ["directory?hist=1", C.listed, "listed on the National Register", "h"], ["historic", C.haer, "Historic American Engineering Record surveys", "h"], ["bridges", C.featured, "featured bridges with their own page", ""]]
    .map(([u, n, w, c]) => '<a class="' + c + '" href="' + u.replace(/^([a-z-]+)/, "$1.html") + '"><b>' + fmt(n) + "</b><span>" + w + "</span></a>").join("") + "</div>";
  const mapBox = '<div class="ob-map" role="region" aria-label="Map of bridges in the United States"></div>';

  await page("index", "Home", [
    nb("hero", { kicker: "Every bridge in the United States", heading: "Only Bridges",
      text: fmt(C.nbi) + " highway bridges from the federal National Bridge Inventory on one map, " + fmt(H) + " of them historic, and " + fmt(C.featured) + " famous and historic bridges with photographs and their stories.",
      button_text: "Find a bridge", button_link: "directory", call_button: false, image: hero, layout: "background" }),
    nb("html", { html: stats }),
    nb("html", { html: "<h2>The map</h2><p>From far away each state is a bubble; zoom in, or click a state, and every bridge appears. Rust and orange dots are historic bridges, gold dots are the featured bridges with their own pages. Filter by state, era, type and historic status.</p>" + mapBox }),
    coll({ heading: "Featured bridges", intro: "Suspension giants, covered bridges, iron trusses and stone arches: the best-known bridges in the country, each with its own page.", limit: 6, search: false, filters: false, sort: "manual" }),
    nb("columns", { heading: "Inside Only Bridges", style: "cards", areas: [
      { heading: "The directory", text: "<p>Search every bridge in a state by road, river, county or structure number, and filter by era, type, material, condition and historic status.</p>", button_text: "Open the directory", button_link: "directory" },
      { heading: "Historic bridges", text: "<p>Bridges listed on or eligible for the National Register of Historic Places, and the Historic American Engineering Record's drawings and photographs.</p>", button_text: "Historic bridges", button_link: "historic" },
      { heading: "Every record", text: "<p>Each bridge has a record page: when it was built, its design and material, its length and spans, its traffic and its latest inspection ratings.</p>", button_text: "How it works", button_link: "about" } ] }),
  ], { seo_title: "Only Bridges: a map and directory of every bridge in the United States", seo_description: "Explore " + fmt(C.nbi) + " U.S. bridges from the National Bridge Inventory on a map and in a searchable directory, with historic bridges highlighted and " + fmt(C.featured) + " famous bridges profiled." });
  await page("map", "Map", [nb("html", { html: "<h1>The bridge map</h1><p>Every bridge in the National Bridge Inventory. From far away each state is a bubble sized by the bridges that match your filters, with the historic bridges as dots; zoom in, or click a state, and every bridge appears. Click a dot for its record.</p>" + mapBox })],
    { seo_title: "Map of U.S. bridges, historic bridges highlighted | Only Bridges", seo_description: "An interactive map of " + fmt(C.nbi) + " bridges in the United States, filterable by state, era, type and historic status." });
  await page("directory", "Directory", [nb("html", { html: "<h1>The bridge directory</h1><p>Choose a state to search every one of its bridges in the National Bridge Inventory, or browse the " + fmt(C.featured) + ' featured bridges. Every bridge opens its own record page.</p><div class="ob-dir"></div>' })],
    { seo_title: "Directory of U.S. bridges by state | Only Bridges", seo_description: "Search " + fmt(C.nbi) + " U.S. bridges by state, county, road, river, era, type, material, condition and historic status." });
  await page("bridges", "Featured bridges", [nb("text", { heading: "Featured bridges", body: "<p>" + fmt(C.featured) + " famous and historic American bridges, each with a photograph from Wikimedia Commons, the opening of its Wikipedia article and, where the bridge carries a public road, its National Bridge Inventory record. Filter by state, era, type or historic status, or search by name.</p>" }), coll()],
    { seo_title: "Famous and historic American bridges | Only Bridges", seo_description: fmt(C.featured) + " famous and historic U.S. bridges with photographs: covered bridges, trusses, arches, suspension and movable bridges." });
  await page("historic", "Historic bridges", [nb("text", { heading: "Historic bridges", body:
    "<p>Every state reports each bridge's historic significance to the Federal Highway Administration (National Bridge Inventory item 37). In the 2025 inventory, <strong>" + fmt(C.listed) + "</strong> bridges are listed on the National Register of Historic Places, <strong>" + fmt(C.eligible) + "</strong> are eligible for it and <strong>" + fmt(C.possibly) + "</strong> are possibly eligible. On the map they are the rust, orange and amber dots.</p>" +
    "<ul><li><a href=\"map.html?hist=any\">Map of historic bridges</a></li><li><a href=\"directory.html?hist=1&amp;st=PA\">Listed bridges in Pennsylvania</a> (choose any state in the directory)</li><li><a href=\"bridges.html\">Featured historic bridges</a> with photographs</li></ul>" +
    "<h3>The Historic American Engineering Record</h3><p>Since 1969 the National Park Service's Historic American Engineering Record (HAER) has documented important engineering works with measured drawings, large-format photographs and written histories, kept at the Library of Congress. Only Bridges lists <strong>" + fmt(C.haer) + "</strong> HAER and HABS bridge surveys; switch on \"HAER surveys\" on the <a href=\"map.html\">map</a> to see those with a known location, and follow a dot to the drawings.</p>" +
    "<h3>National Historic Landmarks</h3><p>The highest designation: bridges such as the Brooklyn Bridge and the Eads Bridge. Choose \"National Historic Landmarks\" under historic status on the <a href=\"bridges.html\">featured bridges</a> or the <a href=\"directory.html?hist=nhl\">directory</a>.</p>" })],
    { seo_title: "Historic bridges of the United States | Only Bridges", seo_description: "Bridges listed on or eligible for the National Register of Historic Places, and Historic American Engineering Record surveys, on a map." });
  await page("bridge", "Bridge record", [nb("html", { html: '<div class="ob-record"><p>Open a bridge from the <a href="map.html">map</a> or the <a href="directory.html">directory</a> to see its record.</p></div>' })],
    { seo_title: "Bridge record | Only Bridges", seo_description: "A bridge's National Bridge Inventory record: when it was built, its design, length, traffic and latest inspection ratings." });
  await page("about", "About", [nb("text", { heading: "About Only Bridges", body:
    "<p>Only Bridges puts every highway bridge in the United States on one map and in one searchable directory, with the historic ones highlighted. It is built from the federal government's own bridge records, open data from Wikidata and Wikipedia, and freely licensed photographs from Wikimedia Commons.</p>" +
    "<h3>What is in it</h3><ul><li><strong>" + fmt(C.nbi) + " bridges</strong> from the 2025 National Bridge Inventory: every public-road bridge longer than 20 feet (6.1 m), including culverts, in the 50 states, the District of Columbia, Puerto Rico and the U.S. Virgin Islands. Each has a record page.</li>" +
    "<li><strong>" + fmt(C.featured) + " featured bridges</strong>, each with its own page, chosen from Wikidata's U.S. bridges by how well known and well documented they are. Many are railroad, footbridges or closed bridges that the highway inventory leaves out.</li>" +
    "<li><strong>" + fmt(C.haer) + " Historic American Engineering Record surveys</strong> of bridges at the Library of Congress.</li></ul>" +
    "<h3>Reading a record</h3><p>Names in the inventory are the road the bridge carries and the feature it crosses (\"US 101 over Golden Gate\"). Condition ratings run from 9 (excellent) to 0 (failed); \"Poor\" overall means one of the main parts is rated 4 or lower, not that the bridge is unsafe: unsafe bridges are closed. Coordinates are as each state reported them and are sometimes a little off.</p>" +
    "<h3>Not affiliated</h3><p>Only Bridges is a free public project from Tenshi Systems. It isn't connected with the Federal Highway Administration, the National Park Service, the Library of Congress or any state transportation department.</p>" })]);
  await page("sources", "Sources", [nb("text", { heading: "Sources and licences", body:
    "<ul><li><strong>Bridges:</strong> <a href=\"https://www.fhwa.dot.gov/bridge/nbi.cfm\">National Bridge Inventory</a>, Federal Highway Administration, 2025 submission (public domain, U.S. government work).</li>" +
    "<li><strong>Historic significance:</strong> NBI item 37, reported by each state; National Register reference numbers via Wikidata; the <a href=\"https://www.nps.gov/subjects/nationalregister/index.htm\">National Register of Historic Places</a> (National Park Service).</li>" +
    "<li><strong>HAER:</strong> <a href=\"https://www.loc.gov/collections/historic-american-buildings-landscapes-and-engineering-records/\">HABS/HAER/HALS collection</a>, Library of Congress.</li>" +
    "<li><strong>Featured bridges:</strong> <a href=\"https://www.wikidata.org/\">Wikidata</a> (CC0) for names, places, dates and designations; the opening of each bridge's <a href=\"https://en.wikipedia.org/\">Wikipedia</a> article under <a href=\"https://creativecommons.org/licenses/by-sa/4.0/\">CC BY-SA 4.0</a>, linked to the exact version used.</li>" +
    "<li><strong>Pictures:</strong> <a href=\"https://commons.wikimedia.org/\">Wikimedia Commons</a>, each credited with its author and licence on its page; only freely licensed or public-domain files are used.</li>" +
    "<li><strong>County names:</strong> U.S. Census Bureau.</li><li><strong>Maps:</strong> &copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors, drawn with <a href=\"https://leafletjs.com/\">Leaflet</a>.</li></ul>" })]);
  await page("contact", "Contact", [nb("text", { heading: "Contact", body: "<p>Corrections, a better photograph of a bridge, or a bridge we should feature. To report a safety problem with a bridge, call the state department of transportation or 911, not this site.</p>" }), nb("contact_form", { preset: "contact", heading: "Send a message" })]);
  await page("privacy", "Privacy", [nb("text", { heading: "Privacy", body: "<p>Only Bridges has no accounts and no advertising and doesn't track you across sites. Messages sent through the contact form reach the project inbox; your email address is used only to reply. The maps load their tiles from OpenStreetMap, which sees your IP address as any website does.</p>" })]);
  await page("terms", "Terms", [nb("text", { heading: "Terms", body: "<p>Only Bridges is provided as is, for information and enjoyment; for engineering or safety decisions use the state's own records. Wikipedia text stays under CC BY-SA 4.0 and pictures under the licence on each file; reuse them on those terms, with credit. The bridge data is public domain.</p>" })]);
  for (const s of ["services", "work"]) if (P[s] && fresh.has(s)) { await api("DELETE", "/api/pages/" + P[s]); delete P[s]; }
  // entry pages link back ("← All bridges") to the first page holding the collection, so Featured bridges comes before Home
  const ids = order.concat(Object.values(P).filter((i) => !order.includes(i)));
  ids.splice(ids.indexOf(P.bridges), 1); ids.unshift(P.bridges);
  await api("POST", "/api/sites/" + sid + "/pages/order", { ids }).catch((e) => say("order: " + e.message));
  say("pages: " + Object.keys(P).join(", "));

  // 5. business profile, header and footer
  await api("POST", "/api/sites/" + sid + "/profile", { company: { name: "Only Bridges", tagline: "Every bridge in the United States",
    description: "Only Bridges maps every bridge in the National Bridge Inventory, highlights the historic ones and profiles famous American bridges. A free public project from Tenshi Systems." },
    seo: { title: "Only Bridges: every bridge in the United States", description: "A map and directory of every U.S. bridge in the National Bridge Inventory, with historic bridges highlighted." } }).catch((e) => say("profile: " + e.message));
  const ch = await api("GET", "/api/sites/" + sid + "/chrome");
  const L = (a) => a.map(([label, link]) => ({ label, link }));
  ch.header = Object.assign(ch.header || {}, { enabled: true, show_name: true, show_phone: false, menu: "custom", cta_text: "Find a bridge", cta_link: "directory",
    links: L([["Map", "map"], ["Directory", "directory"], ["Featured", "bridges"], ["Historic", "historic"], ["About", "about"]]) });
  ch.footer = Object.assign(ch.footer || {}, { enabled: true, show_contact: false,
    about: "Every bridge in the National Bridge Inventory on one map, the historic ones highlighted, and famous American bridges with their stories. A free public project from Tenshi Systems, not connected with any government agency.",
    columns: [{ heading: "Explore", links: L([["Map", "map"], ["Directory", "directory"], ["Featured bridges", "bridges"], ["Historic bridges", "historic"]]) },
              { heading: "About", links: L([["About", "about"], ["Sources", "sources"], ["Contact", "contact"], ["Privacy", "privacy"], ["Terms", "terms"]]) }],
    copyright: "© {year} Tenshi Systems · Bridge data: FHWA National Bridge Inventory (public domain) · Text from Wikipedia under CC BY-SA 4.0 · Pictures under the licence on each file" });
  await api("PUT", "/api/sites/" + sid + "/chrome", ch);
  say("header and footer set");

  if (O.deploy) { const d = await api("POST", "/api/sites/" + sid + "/deploy", { note: "Only Bridges: built from the onlybridges builder" }); say("deployed: " + (d.build && d.build.status) + " " + (d.url || "")); }
  window.OB_DONE = true;
})().catch((e) => { (window.OB_LOG = window.OB_LOG || []).push("STOPPED: " + e.message); window.OB_DONE = true; });
